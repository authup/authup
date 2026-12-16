/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { X509Certificate } from '@peculiar/x509';
import { readCertificateSubject } from '../../../../../core/index.ts';
import { normalizeRequestPath } from './issuance.ts';

const FORWARD_AUTH_PATH = '/forward-auth';

const LOG_VALUE_MAX_LENGTH = 500;

// Line breaks, and what JSON.stringify leaves as it is but a log viewer may act on.
const UNPRINTABLE_PATTERN = /[\p{C}\p{Zl}\p{Zp}]/gu;

export function isForwardAuthPath(path: string) : boolean {
    return normalizeRequestPath(path) === FORWARD_AUTH_PATH;
}

/**
 * One quoted, bounded log value out of text a caller may have chosen.
 */
export function quoteLogValue(input: string) : string {
    return JSON.stringify(input.slice(0, LOG_VALUE_MAX_LENGTH).replace(UNPRINTABLE_PATTERN, '?'));
}

export function describeCertificateSubject(certificate: X509Certificate) : string {
    let subject : string;

    try {
        subject = readCertificateSubject(certificate);
    } catch {
        return 'unreadable';
    }

    return quoteLogValue(subject);
}
