/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidationError } from '@authup/errors';
import { ProvisioningEntityStrategyType } from '../../strategy/index.ts';
import type { RealmProvisioningEntity } from '../realm/types.ts';
import { assertCertificateSubjectLength, canonicalizeCertificateSubject } from '../../../client-certificate/index.ts';

/**
 * The canonical subject of a declaration. The message leaves the value out,
 * since a pasted certificate ends up here as well.
 */
export function resolveProvisioningCertificateSubject(input: string): string {
    let subject: string;

    try {
        subject = canonicalizeCertificateSubject(input);
    } catch (e) {
        throw new ValidationError({
            message: 'The certificate subject could not be read. Write it as KEY=value parts, like "CN=etl, O=Example".',
            cause: e,
        });
    }

    assertCertificateSubjectLength(subject);

    return subject;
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
                const subject = readSubject(attributes.subject);

                if (!subject) {
                    continue;
                }

                const names = [realm.attributes.name, client.attributes.name, attributes.trustAnchor];
                const key = JSON.stringify([...names.map((name) => name?.trim().toLowerCase()), subject]);
                const isAbsent = strategy?.type === ProvisioningEntityStrategyType.ABSENT;

                if ((declared.get(key) ?? isAbsent) !== isAbsent) {
                    throw new ValidationError(
                        `The certificate identity (trust anchor '${attributes.trustAnchor}', subject '${subject}') ` +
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
 * A subject that can not be read is refused where it is synchronized.
 */
function readSubject(input: string): string | undefined {
    try {
        return resolveProvisioningCertificateSubject(input);
    } catch {
        return undefined;
    }
}
