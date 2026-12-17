/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import '../../../core/client-certificate/reflect.ts';
import { X509Certificate } from '@peculiar/x509';
import { BadRequestError } from '@authup/errors';
import { base64ToArrayBuffer } from '@authup/kit';
import type { IAppEvent } from 'routup';
import type { ClientCertificateEvidence } from '../../../core/index.ts';
import {
    buildClientCertificateThumbprint,
    parseClientCertificateChain,
} from '../../../core/index.ts';
import type { CertificateSource } from './types.ts';

const PEM_BEGIN_MARKER = '-----BEGIN CERTIFICATE-----';
const MAX_CERTIFICATE_HEADER_LENGTH = 128 * 1024;
const MAX_CERTIFICATE_CHAIN_LENGTH = 10;
const STRUCTURED_BINARY_PATTERN = /^:([A-Za-z0-9+/]*={0,2}):$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export async function extractClientCertificateEvidence(
    event: IAppEvent,
    source: CertificateSource,
): Promise<ClientCertificateEvidence | undefined> {
    if (source === 'disabled') {
        return undefined;
    }

    let result: Omit<ClientCertificateEvidence, 'thumbprint'> | undefined;

    if (source === 'standard') {
        result = extractStandardEvidence(event);
    } else if (source === 'forwarded') {
        result = extractForwardedEvidence(event);
    } else {
        throw new BadRequestError('The client certificate source is not configured correctly.');
    }

    if (!result) {
        return undefined;
    }

    return {
        ...result,
        thumbprint: await buildClientCertificateThumbprint(result.certificate),
    };
}

function extractStandardEvidence(
    event: IAppEvent,
): Omit<ClientCertificateEvidence, 'thumbprint'> | undefined {
    const leafHeader = event.headers.get('client-cert');
    const chainHeader = event.headers.get('client-cert-chain');

    if (!leafHeader) {
        if (chainHeader) {
            throw certificateHeaderError();
        }

        return undefined;
    }

    assertHeaderLength(leafHeader);

    const certificate = parseStructuredCertificate(leafHeader);
    const chain = chainHeader ? parseStructuredCertificateList(chainHeader) : [];

    return { certificate, chain };
}

function extractForwardedEvidence(
    event: IAppEvent,
): Omit<ClientCertificateEvidence, 'thumbprint'> | undefined {
    const value = event.headers.get('x-forwarded-tls-client-cert');

    if (!value) {
        return undefined;
    }

    assertHeaderLength(value);

    let pem: string;

    try {
        // In an escaped value `+` represents a space and a literal base64 plus
        // sign arrives as `%2B`. An unescaped one (raw PEM, or the bare base64
        // Traefik sends) carries its plus signs as they are.
        pem = value.includes('%') && !value.includes(PEM_BEGIN_MARKER) ?
            decodeURIComponent(value.replace(/\+/g, '%20')) :
            value;
    } catch {
        throw certificateHeaderError();
    }

    if (!pem.includes(PEM_BEGIN_MARKER)) {
        return parseBareCertificates(pem);
    }

    let certificates: X509Certificate[];

    try {
        certificates = parseClientCertificateChain(pem);
    } catch {
        throw certificateHeaderError();
    }

    if (certificates.length !== 1 || !certificates[0]) {
        throw certificateHeaderError();
    }

    return {
        certificate: certificates[0],
        chain: [],
    };
}

/**
 * Traefik's `passTLSClientCert.pem`: the certificates of the handshake, leaf
 * first, as base64 without PEM markers, joined by a comma. Entries are not
 * trimmed: a header a proxy appended to the caller's own arrives joined by a
 * comma and a space, and its first entry would be the caller's choice.
 */
function parseBareCertificates(
    value: string,
): Omit<ClientCertificateEvidence, 'thumbprint'> {
    const items = value.split(',');

    if (items.length > MAX_CERTIFICATE_CHAIN_LENGTH + 1) {
        throw certificateHeaderError();
    }

    const [certificate, ...chain] = items.map((item) => {
        if (!BASE64_PATTERN.test(item)) {
            throw certificateHeaderError();
        }

        return parseBase64Certificate(item);
    });

    if (!certificate) {
        throw certificateHeaderError();
    }

    return { certificate, chain };
}

function parseStructuredCertificateList(value: string): X509Certificate[] {
    assertHeaderLength(value);

    const items = value.split(',').map((item) => item.trim());
    const hasInvalidChain = items.length > MAX_CERTIFICATE_CHAIN_LENGTH ||
        items.some((item) => item.length === 0);

    if (hasInvalidChain) {
        throw certificateHeaderError();
    }

    return items.map(parseStructuredCertificate);
}

function parseStructuredCertificate(value: string): X509Certificate {
    const match = STRUCTURED_BINARY_PATTERN.exec(value.trim());

    if (!match?.[1]) {
        throw certificateHeaderError();
    }

    return parseBase64Certificate(match[1]);
}

function parseBase64Certificate(value: string): X509Certificate {
    try {
        const raw = base64ToArrayBuffer(value);

        if (raw.byteLength === 0) {
            throw certificateHeaderError();
        }

        const certificate = new X509Certificate(raw);

        if (
            certificate.toString('base64').replace(/=+$/, '') !==
            value.replace(/=+$/, '')
        ) {
            throw certificateHeaderError();
        }

        return certificate;
    } catch {
        throw certificateHeaderError();
    }
}

function assertHeaderLength(value: string): void {
    if (value.length > MAX_CERTIFICATE_HEADER_LENGTH) {
        throw certificateHeaderError();
    }
}

function certificateHeaderError(): BadRequestError {
    return new BadRequestError('The forwarded client certificate header is malformed.');
}
