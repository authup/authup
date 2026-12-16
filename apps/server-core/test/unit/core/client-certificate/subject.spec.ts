/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFileSync } from 'node:fs';
import { ValidationError } from '@authup/errors';
import { Name, X509Certificate } from '@peculiar/x509';
import { describe, expect, it } from 'vitest';
import {
    canonicalizeCertificateSubject,
    readCertificateSubject,
} from '../../../../src/core/client-certificate/index.ts';

function readCertificate(name: string): X509Certificate {
    return new X509Certificate(readFileSync(
        new URL(`../../../data/certificates/${name}`, import.meta.url),
        'utf8',
    ));
}

describe('core/client-certificate/subject', () => {
    it.each([
        ['C=DE, O=UKx, CN=etl', 'C=DE, O=UKx, CN=etl'],
        ['CN=etl,O=UKx', 'CN=etl, O=UKx'],
        [' cn = etl , o = UKx ', 'CN=etl, O=UKx'],
        ['emailAddress=a@b.de, CN=x', 'E=a@b.de, CN=x'],
        ['CN=a\\, b, O=x', 'CN=a\\, b, O=x'],
        ['CN=a + O=b, C=DE', 'CN=a+O=b, C=DE'],
        ['CN=a=b', 'CN=a=b'],
        ['CN=Universitätsklinikum', 'CN=Universitätsklinikum'],
        ['CN=\\ a\\ ', 'CN=\\ a\\ '],
        ['2.5.4.3=etl, 2.5.4.5=1', 'CN=etl, 2.5.4.5=1'],
    ])('canonicalizes %s', (input, expected) => {
        expect(canonicalizeCertificateSubject(input)).toBe(expected);
    });

    it.each([
        '',
        'garbage',
        'CN=x, garbage',
        '/C=DE/CN=etl',
        'CN=',
        'CN=x,',
        'CN=x, , O=y',
        'serialNumber=1, CN=x',
    ])('refuses %s', (input) => {
        expect(() => canonicalizeCertificateSubject(input)).toThrow(ValidationError);
    });

    // The library reads each of these as another, shorter subject.
    it.each([
        'CN=a "b" c',
        'CN="a, b", O=x',
        'CN=a\\',
        'CN=a\\\\, O=b',
        'CN=a\nb',
        'CN=M\\C3\\BCller',
        'the CN=x',
    ])('refuses %j, which would not be read completely', (input) => {
        expect(() => canonicalizeCertificateSubject(input)).toThrow(ValidationError);
    });

    // Stripping any of these would store the subject of another certificate.
    it.each([
        'CN=\u00a0a',
        'CN=a\u00a0',
        'CN= \u00a0 a',
        'CN=\\\u00a0a',
        'CN=a\\\u00a0',
        'CN=\u3000a, O=x',
        'O=x, CN=a\ufeff',
        '\u00a0CN=a',
        'CN\u00a0=a',
        'O=x,\u00a0CN=a',
    ])('refuses %j, which has whitespace other than a space at an end', (input) => {
        expect(() => canonicalizeCertificateSubject(input)).toThrow(ValidationError);
    });

    it('keeps whitespace inside a value', () => {
        expect(canonicalizeCertificateSubject('CN=a\u00a0b  c')).toBe('CN=a\u00a0b  c');
    });

    it.each([
        'CN=a\0',
        'CN=a\0b',
        'CN=a\\\0b',
        'CN=a\tb',
        'CN=a\n',
        '\nCN=a',
        'CN=a\r\n, O=b',
        'CN=a\u007fb',
        'CN=a\u0085b',
    ])('refuses %j, which has a control character', (input) => {
        expect(() => canonicalizeCertificateSubject(input)).toThrow(ValidationError);
    });

    // The library writes the first line break or tab as a hex escape.
    it.each([
        'a\0b',
        'a\nb',
        'a\tb',
        '\r',
        'a\u0085b',
    ])('refuses a certificate whose subject value is %j', (value) => {
        const subject = new Name([{ CN: [{ utf8String: value }] }]).toString();

        expect(() => readCertificateSubject({ subject } as X509Certificate)).toThrow(ValidationError);
    });

    it('reads a subject whose backslash precedes letters', () => {
        const subject = new Name([{ CN: [{ utf8String: 'a\\0Ab' }] }]).toString();

        expect(readCertificateSubject({ subject } as X509Certificate)).toBe('CN=a\\\\0Ab');
    });

    it('is case sensitive in values and keeps the order', () => {
        expect(canonicalizeCertificateSubject('CN=Etl, O=x')).not.toBe(canonicalizeCertificateSubject('O=x, CN=etl'));
        expect(canonicalizeCertificateSubject('CN=Etl')).not.toBe(canonicalizeCertificateSubject('CN=etl'));
        expect(canonicalizeCertificateSubject('CN=etl, O=x')).not.toBe(canonicalizeCertificateSubject('O=x, CN=etl'));
    });

    it('reads the subject of a fixture leaf', () => {
        expect(readCertificateSubject(readCertificate('client-direct-leaf.pem'))).toBe('CN=Authup-mTLS-Direct-Client');
    });

    it('reads a subject the way its canonical text is stored', () => {
        const subject = new Name([{ C: ['DE'] }, { O: ['a, b+c "d" <e>; '] }, { CN: [{ utf8String: '#x' }] }]).toString();

        expect(readCertificateSubject({ subject } as X509Certificate)).toBe(subject);
        expect(canonicalizeCertificateSubject(subject)).toBe(subject);
    });

    it('refuses a certificate without a subject', () => {
        expect(() => readCertificateSubject({ subject: '' } as X509Certificate)).toThrow(ValidationError);
    });
});
