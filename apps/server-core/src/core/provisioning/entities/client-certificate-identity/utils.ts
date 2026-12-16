/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientCertificateIdentityType } from '@authup/core-kit';
import type { ClientCertificateIdentity } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { REALM_WILDCARD_NAME } from '../../constants.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import type { ClientProvisioningEntity } from '../client/types.ts';
import type { RealmProvisioningEntity } from '../realm/types.ts';
import type { ClientCertificateIdentityProvisioningEntity } from './types.ts';
import {
    canonicalizeCertificateSubject,
    canonicalizeCertificateValue,
    isClientCertificateURI,
} from '../../../client-certificate/index.ts';

/**
 * The canonical value of a declaration. The message leaves the value out,
 * since a pasted certificate ends up here as well.
 */
export function resolveProvisioningCertificateValue(
    type: ClientCertificateIdentity['type'],
    input: string,
): string {
    if (type === ClientCertificateIdentityType.SUBJECT) {
        try {
            canonicalizeCertificateSubject(input);
        } catch (e) {
            // The message of the API asks for a certificate, which a file can not hold.
            throw new ValidationError({
                message: 'The certificate subject could not be read. Write it as KEY=value parts, like "CN=etl, O=Example".',
                cause: e,
            });
        }
    }

    return canonicalizeCertificateValue(type, input);
}

/**
 * An identity declared both `absent` and present would come and go with every
 * pass. Checked on the merged sources: of two files naming one identity the
 * later wins, so a contradiction left over stands in a single file.
 *
 * An identity that could never be applied is refused here as well, before
 * anything is written: the client would be left on the URI SAN rule.
 */
export function assertCertificateIdentitiesConsistent(realms: RealmProvisioningEntity[]): void {
    const declared = new Map<string, boolean>();

    for (const realm of realms) {
        for (const client of realm.relations?.clients ?? []) {
            for (const { attributes, strategy } of client.relations?.certificateIdentities ?? []) {
                const value = readValue(attributes);

                if (!value) {
                    continue;
                }

                const names = [realm.attributes.name, client.attributes.name, attributes.trustAnchor];
                const key = JSON.stringify([...names.map((name) => name?.trim().toLowerCase()), attributes.type, value]);
                const isAbsent = strategy?.type === ProvisioningEntityStrategyType.ABSENT;

                if (!isAbsent) {
                    assertClientURIApplicable(realm, client, attributes, value);
                }

                if ((declared.get(key) ?? isAbsent) !== isAbsent) {
                    throw new ValidationError(
                        `The certificate identity (trust anchor '${attributes.trustAnchor}', ${attributes.type} '${value}') ` +
                        `of the client '${client.attributes.name}' in the realm '${realm.attributes.name}' ` +
                        'is declared both absent and present.',
                    );
                }

                declared.set(key, isAbsent);
            }
        }
    }
}

/**
 * The URI of a client holds its uuid, which authup assigns: no file can name
 * the one of a client still to be created, and no two realms share one.
 */
function assertClientURIApplicable(
    realm: RealmProvisioningEntity,
    client: ClientProvisioningEntity,
    { trustAnchor, type }: ClientCertificateIdentityProvisioningEntity['attributes'],
    value: string,
): void {
    if (!isClientCertificateURI(type, value)) {
        return;
    }

    const describe = (scope: string) => `The certificate identity (trust anchor '${trustAnchor}', ${type} '${value}') ` +
        `of the client '${client.attributes.name}' in ${scope}`;
    const remedy = 'Declare it in the entry of its realm with the strategy merge once the client exists, or add it in the admin console.';

    if (realm.attributes.name === REALM_WILDCARD_NAME) {
        throw new ValidationError(
            `${describe('the wildcard realm entry')} names one client, but the entry applies to a client in every realm. ${remedy}`,
        );
    }

    if (normalizeEntityProvisioningStrategy(client.strategy).type === ProvisioningEntityStrategyType.CREATE_ONLY) {
        throw new ValidationError(
            `${describe(`the realm '${realm.attributes.name}'`)} can not be applied with the client strategy createOnly: ` +
            `a new client gets another uuid, and an existing one is left alone. ${remedy}`,
        );
    }
}

/**
 * A value that can not be read is refused where it is synchronized.
 */
function readValue(attributes: ClientCertificateIdentityProvisioningEntity['attributes']): string | undefined {
    try {
        return resolveProvisioningCertificateValue(attributes.type, attributes.value);
    } catch {
        return undefined;
    }
}
