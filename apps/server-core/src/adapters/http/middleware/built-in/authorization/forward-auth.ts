/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { X509Certificate } from '@peculiar/x509';
import { CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH } from '@authup/core-kit';
import { readCertificateSubject } from '../../../../../core/index.ts';
import { normalizeRequestPath } from './issuance.ts';

const FORWARD_AUTH_PATH = '/forward-auth';

// What JSON.stringify leaves as it is, but a log viewer may act on.
const UNPRINTABLE_PATTERN = /[\p{C}\p{Zl}\p{Zp}]/gu;

export function isForwardAuthPath(path: string) : boolean {
    return normalizeRequestPath(path) === FORWARD_AUTH_PATH;
}

/**
 * The subject as one quoted, bounded log value: the caller chooses it.
 */
export function describeCertificateSubject(certificate: X509Certificate) : string {
    let subject : string;

    try {
        subject = readCertificateSubject(certificate);
    } catch {
        return 'unreadable';
    }

    return JSON.stringify(subject.slice(0, CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH).replace(UNPRINTABLE_PATTERN, '?'));
}
