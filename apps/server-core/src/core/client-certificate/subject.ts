/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import './reflect.ts';
import { Name } from '@peculiar/x509';
import type { X509Certificate } from '@peculiar/x509';
import { CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH } from '@authup/core-kit';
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
const VALUE_PATTERN = /^ *((?:\\.|[^\\])+?) *$/su;

// Only the ASCII space is padding: any other whitespace at an end is refused,
// since dropping it would name another certificate.
const OUTER_WHITESPACE_PATTERN = /^[^\S ]|[^\S ]$/u;

const CONTROL_CHARACTER_PATTERN = /\p{Cc}/u;

// A hex escape (`\C3\BC`) names a byte, which the library reads as letters.
const SAFE_ESCAPES_PATTERN = /^(?:\\[^0-9A-Za-z]|[^\\])*$/su;

function createError(): ValidationError {
    return new ValidationError(
        'The certificate subject could not be read completely. Paste the certificate (PEM) instead.',
    );
}

function createControlCharacterError(): ValidationError {
    return new ValidationError('The certificate subject must not contain control characters.');
}

function parseSubject(input: string): SubjectPart[] {
    const parts: SubjectPart[] = [];

    let length = 0;

    for (const [match, text = '', separator = ''] of input.matchAll(PART_PATTERN)) {
        const index = text.indexOf('=');
        const key = text.slice(0, Math.max(index, 0)).replace(/^ +| +$/g, '').toUpperCase();
        const value = VALUE_PATTERN.exec(text.slice(index + 1))?.[1];

        if (
            !value ||
            !KEY_PATTERN.test(key) ||
            !SAFE_ESCAPES_PATTERN.test(value) ||
            OUTER_WHITESPACE_PATTERN.test(value)
        ) {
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
    if (CONTROL_CHARACTER_PATTERN.test(input)) {
        throw createControlCharacterError();
    }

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

/**
 * Checks the stored form: escaping lengthens a subject, so a limit on the
 * input does not cover it.
 */
export function assertCertificateSubjectLength(subject: string): void {
    if (subject.length > CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH) {
        throw new ValidationError(`The certificate subject must not exceed ${CLIENT_CERTIFICATE_SUBJECT_MAX_LENGTH} characters.`);
    }
}

export function readCertificateSubject(certificate: X509Certificate): string {
    const { subject } = certificate;

    if (!subject) {
        throw new ValidationError('The certificate has no subject.');
    }

    // The library writes the first line break or tab as a hex escape and
    // leaves every other control character as it is.
    if (CONTROL_CHARACTER_PATTERN.test(subject) || !SAFE_ESCAPES_PATTERN.test(subject)) {
        throw createControlCharacterError();
    }

    return subject;
}
