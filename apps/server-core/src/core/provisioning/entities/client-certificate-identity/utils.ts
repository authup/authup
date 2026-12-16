/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { canonicalizeCertificateSubject } from '../../../client-certificate/index.ts';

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

    if (subject.length > CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH) {
        throw new ValidationError(`The certificate subject must not exceed ${CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH} characters.`);
    }

    return subject;
}
