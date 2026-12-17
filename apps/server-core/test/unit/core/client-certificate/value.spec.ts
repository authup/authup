/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH, ClientCertificateIdentityType } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import {
    Extension,
    SubjectAlternativeNameExtension,
    X509Certificate,
    X509CertificateGenerator,
} from '@peculiar/x509';
import type { JsonGeneralName } from '@peculiar/x509';
import {
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    assertCertificateNamesComparable,
    assertCertificateValueOwner,
    canonicalizeCertificateSubject,
    canonicalizeCertificateValue,
    readCertificateValue,
    readCertificateValues,
} from '../../../../src/core/client-certificate/index.ts';

const {
    SUBJECT,
    DNS,
    URI,
} = ClientCertificateIdentityType;

describe('core/client-certificate/value', () => {
    let keys: CryptoKeyPair;

    beforeAll(async () => {
        keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    });

    async function build(extensions: Extension[], name = 'CN=etl'): Promise<X509Certificate> {
        const certificate = await X509CertificateGenerator.createSelfSigned({
            name,
            keys,
            signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
            extensions,
        });

        return new X509Certificate(certificate.rawData);
    }

    function buildWithNames(...names: JsonGeneralName[]): Promise<X509Certificate> {
        return build([new SubjectAlternativeNameExtension(names)]);
    }

    function buildWithRawNames(...names: [number, Uint8Array][]): Promise<X509Certificate> {
        const content = names.flatMap(([tag, value]) => [tag, value.length, ...value]);

        return build([new Extension('2.5.29.17', false, new Uint8Array([0x30, 0x81, content.length, ...content]))]);
    }

    describe('canonicalizeCertificateValue', () => {
        it('leaves a subject to the canonical form of a subject', () => {
            const input = 'emailAddress=a@b.de,cn=etl';

            expect(canonicalizeCertificateValue(SUBJECT, input)).toBe(canonicalizeCertificateSubject(input));
            expect(() => canonicalizeCertificateValue(SUBJECT, 'etl.example.com')).toThrow(ValidationError);
        });

        it.each([
            ['etl.example.com', 'etl.example.com'],
            ['ETL.Example.COM', 'etl.example.com'],
            ['etl.example.com.', 'etl.example.com'],
            ['xn--mller-kva.example', 'xn--mller-kva.example'],
            ['etl', 'etl'],
            ['1.etl-2.example', '1.etl-2.example'],
            [`${'a'.repeat(63)}.example`, `${'a'.repeat(63)}.example`],
            [`${'a.'.repeat(126)}b`, `${'a.'.repeat(126)}b`],
        ])('canonicalizes the host name %s', (input, expected) => {
            expect(canonicalizeCertificateValue(DNS, input)).toBe(expected);
        });

        it.each([
            '',
            '.',
            '*',
            '*.example.com',
            'a.*.example.com',
            'a*.example.com',
            'a..example.com',
            '.example.com',
            'a.example.com..',
            '-a.example.com',
            'a-.example.com',
            'a_b.example.com',
            `${'a'.repeat(64)}.example`,
            `${'a.'.repeat(126)}bc`,
            '10.0.0.1',
            '10.0.0.1.',
            '1',
            '0x7f.0x1',
            '::1',
            '[::1]',
            'a.example.com:443',
            'https://a.example.com',
            'a@example.com',
            ' a.example.com',
            'a.example.com\n',
            'a.example.com\0',
            'm\u00fcller.example',
            // Lower case of the Kelvin sign is an ASCII k.
            '\u212a.example',
        ])('refuses the host name %j', (input) => {
            expect(() => canonicalizeCertificateValue(DNS, input)).toThrow(ValidationError);
        });

        it.each([
            'spiffe://example.org/ns/prod/sa/etl',
            'urn:uuid:F81D4FAE-7dec-11d0-a765-00a0c91e6bf6',
            'https://Example.com/%7Ea?b=c#d',
            'https://example.com/%7ea',
            'a:%20',
        ])('keeps the uri %s as it is', (input) => {
            expect(canonicalizeCertificateValue(URI, input)).toBe(input);
        });

        it.each([
            '',
            'etl',
            'spiffe:',
            '//example.org/etl',
            '/etl',
            '1a:b',
            ' spiffe://example.org/etl',
            'spiffe://example.org/etl ',
            'spiffe://example.org/e tl',
            'spiffe://example.org/etl\n',
            'spiffe://example.org/etl\0',
            'spiffe://example.org/m\u00fcller',
            'https://example.org/%GG',
            'https://example.org/%',
            'https://example.org/%4',
            'https://example.org/%%41',
        ])('refuses the uri %j', (input) => {
            expect(() => canonicalizeCertificateValue(URI, input)).toThrow(ValidationError);
        });

        it('refuses a value that is too long to store', () => {
            const value = `a:${'b'.repeat(CLIENT_CERTIFICATE_IDENTITY_VALUE_MAX_LENGTH - 2)}`;

            expect(canonicalizeCertificateValue(URI, value)).toBe(value);
            expect(() => canonicalizeCertificateValue(URI, `${value}b`)).toThrow(ValidationError);
            // Escaping lengthens a subject.
            expect(() => canonicalizeCertificateValue(SUBJECT, `CN=${'a;'.repeat(235)}`)).toThrow(ValidationError);
        });
    });

    describe('readCertificateValues', () => {
        it('reads the values of each type only', async () => {
            const certificate = await buildWithNames(
                { type: 'dns', value: 'B.example.com.' },
                { type: 'url', value: 'spiffe://Example.org/etl' },
                { type: 'email', value: 'etl@example.com' },
                { type: 'ip', value: '10.0.0.1' },
                { type: 'dn', value: 'CN=other' },
                { type: 'dns', value: 'a.example.com' },
            );

            expect(readCertificateValues(certificate, SUBJECT)).toEqual(['CN=etl']);
            expect(readCertificateValues(certificate, DNS)).toEqual(['b.example.com', 'a.example.com']);
            expect(readCertificateValues(certificate, URI)).toEqual(['spiffe://Example.org/etl']);
        });

        it('answers no alternative name for a host name in the subject', async () => {
            const certificate = await build([], 'CN=etl.example.com');

            expect(readCertificateValues(certificate, DNS)).toEqual([]);
            expect(readCertificateValues(certificate, URI)).toEqual([]);
        });

        it('answers no subject for a certificate without one', () => {
            expect(readCertificateValues({ subject: '' } as X509Certificate, SUBJECT)).toEqual([]);
            expect(readCertificateValues({ subject: 'CN=a\0b' } as X509Certificate, SUBJECT)).toEqual([]);
        });

        it('names one host name once', async () => {
            const certificate = await buildWithNames(
                { type: 'dns', value: 'a.example.com' },
                { type: 'dns', value: 'A.example.com' },
            );

            expect(readCertificateValues(certificate, DNS)).toEqual(['a.example.com']);
        });

        it('leaves out names no identity can hold', async () => {
            const text = (value: string) => new TextEncoder().encode(value);
            const certificate = await buildWithRawNames(
                [0x82, text('')],
                [0x82, text('*.example.com')],
                [0x82, text('a.example.com\0.evil')],
                [0x82, text('m\u00fcller.example')],
                [0x82, new Uint8Array([0xfc, 0x2e, 0x64, 0x65])],
                [0x82, text('b.example.com')],
                [0x86, text('')],
                [0x86, text('spiffe://m\u00fcller/etl')],
                [0x86, text('spiffe://example.org/etl\0')],
                [0x86, text('b.example.com')],
            );

            expect(readCertificateValues(certificate, DNS)).toEqual(['b.example.com']);
            expect(readCertificateValues(certificate, URI)).toEqual([]);
        });
    });

    describe('assertCertificateNamesComparable', () => {
        it('refuses a certificate with more names than the limit', async () => {
            const names = Array.from({ length: 101 }, (_, index) => ({ type: 'dns' as const, value: `a${index}.example.com` }));
            const accepted = await buildWithNames(...names.slice(0, 100));
            const refused = await buildWithNames(...names);

            expect(() => assertCertificateNamesComparable(accepted)).not.toThrow();
            expect(() => assertCertificateNamesComparable(refused)).toThrow(ValidationError);
        });

        it('refuses a certificate with two subject alternative name extensions', async () => {
            const certificate = await build([
                new SubjectAlternativeNameExtension([{ type: 'dns', value: 'a.example.com' }]),
                new SubjectAlternativeNameExtension([{ type: 'dns', value: 'b.example.com' }]),
            ]);

            expect(() => assertCertificateNamesComparable(certificate)).toThrow(ValidationError);
            expect(() => readCertificateValue(certificate, SUBJECT)).toThrow(ValidationError);
        });

        it('accepts a certificate without alternative names', async () => {
            const certificate = await build([]);

            expect(() => assertCertificateNamesComparable(certificate)).not.toThrow();
        });
    });

    describe('readCertificateValue', () => {
        it('says that the name in the certificate is the problem', async () => {
            const certificate = await buildWithNames({ type: 'dns', value: 'etl_1.example.com' });

            expect(() => readCertificateValue(certificate, DNS)).toThrow(/^The DNS name in the certificate can not be used\. .*letters, digits, hyphens/);
            expect(() => canonicalizeCertificateValue(DNS, 'etl_1.example.com')).toThrow(/^A DNS name may contain ASCII letters, digits, hyphens/);
        });
    });

    describe('assertCertificateValueOwner', () => {
        const clientId = '00000000-0000-4000-8000-000000000072';

        it.each([
            [URI, `urn:authup:client:${clientId}`],
            [URI, 'urn:authup:other:1'],
            [URI, 'spiffe://example.org/etl'],
            [DNS, 'etl.example.com'],
            [SUBJECT, 'CN=urn:authup:client:other'],
        ])('accepts the %s %s', (type, value) => {
            expect(() => assertCertificateValueOwner(type, value, clientId)).not.toThrow();
        });

        it.each([
            'urn:authup:client:00000000-0000-4000-8000-000000000073',
            'urn:authup:client:',
            `urn:authup:client:${clientId}#a`,
            // Scheme and namespace of a URN ignore the case.
            `URN:Authup:client:${clientId}`,
            'urn:authup:CLIENT:00000000-0000-4000-8000-000000000073',
        ])('refuses the uri %s', (value) => {
            expect(() => assertCertificateValueOwner(URI, value, clientId)).toThrow(ValidationError);
        });
    });
});
