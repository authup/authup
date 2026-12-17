/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import './reflect.ts';
import {
    DNS as GENERAL_NAME_DNS,
    URL as GENERAL_NAME_URL,
    SubjectAlternativeNameExtension,
} from '@peculiar/x509';
import type { X509Certificate } from '@peculiar/x509';
import {
    CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH,
    CLIENT_CERTIFICATE_URI_PREFIX,
    ClientCertificateIdentityType,
    buildClientCertificateURI,
} from '@authup/core-kit';
import type { ClientCertificateIdentity } from '@authup/core-kit';
import { ValidationError, isValidationError } from '@authup/errors';
import { canonicalizeCertificateSubject, readCertificateSubject } from './subject.ts';

type CertificateValueType = ClientCertificateIdentity['type'];

/**
 * Every name is a key of the identity lookup, and the certificate is chosen
 * by its holder.
 */
const MAX_ALTERNATIVE_NAMES = 100;

const HOST_NAME_MAX_LENGTH = 253;
const HOST_NAME_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

// A number as the last label makes the name an IPv4 address.
const NUMBER_PATTERN = /^(?:\d+|0[Xx][0-9A-Fa-f]*)$/;

const URI_PATTERN = /^[A-Za-z][A-Za-z0-9+.-]*:(?:%[0-9A-Fa-f]{2}|[\u0021-\u0024\u0026-\u007e])+$/;

const GENERAL_NAME_TYPES = {
    [ClientCertificateIdentityType.DNS]: GENERAL_NAME_DNS,
    [ClientCertificateIdentityType.URI]: GENERAL_NAME_URL,
} as const;

function canonicalizeHostName(input: string): string {
    const name = input.endsWith('.') ? input.slice(0, -1) : input;
    const labels = name.split('.');

    // Checked before lower-casing, which turns some other letters into ASCII.
    const hasInvalidLabel = labels.some((label) => !HOST_NAME_LABEL_PATTERN.test(label));

    if (
        hasInvalidLabel ||
        name.length > HOST_NAME_MAX_LENGTH ||
        NUMBER_PATTERN.test(labels.at(-1)!)
    ) {
        throw new ValidationError('A DNS name may contain ASCII letters, digits, hyphens and dots only, for example etl.example.com. Wildcards, underscores and IP addresses are not supported.');
    }

    return name.toLowerCase();
}

function canonicalizeURI(input: string): string {
    if (!URI_PATTERN.test(input)) {
        throw new ValidationError('The URI must be absolute and contain neither whitespace, characters outside ASCII nor a % without two hexadecimal digits.');
    }

    return input;
}

/**
 * The form a value is stored and compared in.
 */
export function canonicalizeCertificateValue(type: CertificateValueType, input: string): string {
    let output: string;

    switch (type) {
        case ClientCertificateIdentityType.SUBJECT: {
            output = canonicalizeCertificateSubject(input);

            break;
        }
        case ClientCertificateIdentityType.DNS: {
            output = canonicalizeHostName(input);

            break;
        }
        case ClientCertificateIdentityType.URI: {
            output = canonicalizeURI(input);

            break;
        }
        default: {
            throw new ValidationError('The type of the certificate identity is not supported.');
        }
    }

    assertValueLength(output);

    return output;
}

/**
 * Refuses a certificate whose names can not be compared as a whole. It
 * applies to every type of identity: whether a certificate is accepted must
 * not depend on which identities a client has besides the matching one.
 */
export function assertCertificateNamesComparable(certificate: X509Certificate): void {
    const extensions = certificate.getExtensions(SubjectAlternativeNameExtension);

    // Which of two lists counts differs between readers (RFC 5280 section 4.2
    // allows one).
    if (extensions.length > 1) {
        throw new ValidationError('The certificate has more than one subject alternative name extension.');
    }

    const count = extensions[0]?.names.items.length ?? 0;

    if (count > MAX_ALTERNATIVE_NAMES) {
        throw new ValidationError(`The certificate has more than ${MAX_ALTERNATIVE_NAMES} subject alternative names.`);
    }
}

/**
 * The values of the type an identity can be compared with. A value no
 * identity can hold, such as a wildcard host name, is left out.
 */
export function readCertificateValues(certificate: X509Certificate, type: CertificateValueType): string[] {
    const readers = type === ClientCertificateIdentityType.SUBJECT ?
        [() => readStorableSubject(certificate)] :
        readAlternativeNames(certificate, type)
            .map((name) => () => canonicalizeCertificateValue(type, name));
    const output = new Set<string>();

    for (const read of readers) {
        try {
            output.add(read());
        } catch (e) {
            if (!isValidationError(e)) {
                throw e;
            }
        }
    }

    return [...output];
}

/**
 * The one value of the type a certificate carries.
 */
export function readCertificateValue(certificate: X509Certificate, type: CertificateValueType): string {
    assertCertificateNamesComparable(certificate);

    if (type === ClientCertificateIdentityType.SUBJECT) {
        return readStorableSubject(certificate);
    }

    const [name, ...others] = readAlternativeNames(certificate, type);
    const label = type === ClientCertificateIdentityType.DNS ? 'DNS name' : 'URI';

    if (name === undefined) {
        throw new ValidationError(`The certificate has no ${label}. Enter the value instead.`);
    }

    if (others.length > 0) {
        throw new ValidationError(`The certificate has more than one ${label}. Enter the value instead.`);
    }

    try {
        return canonicalizeCertificateValue(type, name);
    } catch (e) {
        if (isValidationError(e)) {
            throw new ValidationError(`The ${label} in the certificate can not be used. ${e.message}`);
        }

        throw e;
    }
}

/**
 * Whether the value is in the namespace of the URI authup defines for a
 * client. Scheme and namespace of a URN ignore the case.
 */
export function isClientCertificateURI(type: CertificateValueType, value: string): boolean {
    return type === ClientCertificateIdentityType.URI &&
        value.toLowerCase().startsWith(CLIENT_CERTIFICATE_URI_PREFIX);
}

/**
 * The URI authup defines for a client names that client only, in exactly the
 * spelling authup gives it.
 */
export function assertCertificateValueOwner(type: CertificateValueType, value: string, clientId: string): void {
    if (isClientCertificateURI(type, value) && value !== buildClientCertificateURI(clientId)) {
        throw new ValidationError(`A URI starting with ${CLIENT_CERTIFICATE_URI_PREFIX} must be the one of this client: ${buildClientCertificateURI(clientId)}.`);
    }
}

function readStorableSubject(certificate: X509Certificate): string {
    const subject = readCertificateSubject(certificate);

    assertValueLength(subject);

    return subject;
}

function readAlternativeNames(
    certificate: X509Certificate,
    type: `${keyof typeof GENERAL_NAME_TYPES}`,
): string[] {
    const names = certificate.getExtension(SubjectAlternativeNameExtension)?.names.items ?? [];

    return names
        .filter((name) => name.type === GENERAL_NAME_TYPES[type])
        .map((name) => name.value);
}

function assertValueLength(value: string): void {
    if (value.length > CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH) {
        throw new ValidationError(`The value must not exceed ${CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH} characters.`);
    }
}
