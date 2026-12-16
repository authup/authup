/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ClientCertificateIdentityType } from '@authup/core-kit';
import type { ClientCertificateIdentity } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { ProvisioningEntityStrategyType } from '../../strategy/index.ts';
import type { RealmProvisioningEntity } from '../realm/types.ts';
import type { ClientCertificateIdentityProvisioningEntity } from './types.ts';
import { canonicalizeCertificateSubject, canonicalizeCertificateValue } from '../../../client-certificate/index.ts';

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
 * A value that can not be read is refused where it is synchronized.
 */
function readValue(attributes: ClientCertificateIdentityProvisioningEntity['attributes']): string | undefined {
    try {
        return resolveProvisioningCertificateValue(attributes.type, attributes.value);
    } catch {
        return undefined;
    }
}
