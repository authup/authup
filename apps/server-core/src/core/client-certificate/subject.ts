/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import './reflect.ts';
import { Name } from '@peculiar/x509';
import type { X509Certificate } from '@peculiar/x509';
import { ValidationError } from '@authup/errors';

type SubjectPart = {
    key: string,
    /**
     * As written, escapes included.
     */
    value: string,
    separator: string,
};

const PART_PATTERN = /((?:\\.|[^\\,+])*)([,+]|$)/gsu;
const KEY_PATTERN = /^(?:[A-Z]+|\d+(?:\.\d+)+)$/;

// A trailing space belongs to the value when it is escaped.
const VALUE_PATTERN = /^\s*((?:\\.|[^\\])+?)\s*$/su;

// A hex escape (`\C3\BC`) names a byte, which the library reads as letters.
const SAFE_ESCAPES_PATTERN = /^(?:\\[^0-9A-Za-z]|[^\\])*$/su;

function createError(): ValidationError {
    return new ValidationError(
        'The certificate subject could not be read completely. Paste the certificate (PEM) instead.',
    );
}

function parseSubject(input: string): SubjectPart[] {
    const parts: SubjectPart[] = [];

    let length = 0;

    for (const [match, text = '', separator = ''] of input.matchAll(PART_PATTERN)) {
        const index = text.indexOf('=');
        const key = text.slice(0, Math.max(index, 0)).trim().toUpperCase();
        const value = VALUE_PATTERN.exec(text.slice(index + 1))?.[1];

        if (!value || !KEY_PATTERN.test(key) || !SAFE_ESCAPES_PATTERN.test(value)) {
            throw createError();
        }

        parts.push({
            key: key === 'EMAILADDRESS' ? 'E' : key,
            value,
            separator,
        });

        length += match.length;

        if (!separator) {
            break;
        }
    }

    if (length !== input.length) {
        throw createError();
    }

    return parts;
}

function unescapeValue(value: string): string {
    return value.replace(/\\(.)/gsu, '$1');
}

/**
 * The form `X509Certificate.subject` has, so a typed subject compares equal
 * to the one of a presented certificate.
 */
export function canonicalizeCertificateSubject(input: string): string {
    const parts = parseSubject(input);

    let output: string;

    try {
        output = new Name(
            parts.map((part) => `${part.key}=${part.value}${part.separator}`).join(''),
        ).toString();
    } catch {
        throw createError();
    }

    // The library drops what it can not read without an error, so the subject
    // counts as read only when every value comes back as it was written.
    const read = parseSubject(output);
    const isComplete = read.length === parts.length &&
        parts.every((part, index) => unescapeValue(part.value) === unescapeValue(read[index]!.value));

    if (!isComplete) {
        throw createError();
    }

    return output;
}

export function readCertificateSubject(certificate: X509Certificate): string {
    const { subject } = certificate;

    if (!subject) {
        throw new ValidationError('The certificate has no subject.');
    }

    return subject;
}
