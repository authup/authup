/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { describe, expect, it } from 'vitest';
import {
    IdentityProviderLDAPAttributesValidator,
    IdentityProviderProtocol,
    parseLdapTlsOptions,
} from '../../../src/index.ts';

const ATTRIBUTES : Record<string, unknown> = {
    protocol: IdentityProviderProtocol.LDAP,
    url: 'ldaps://ldap.example.com',
    user: 'cn=admin,dc=example,dc=com',
    password: 'password',
};

function withTls(tls: unknown) : Record<string, unknown> {
    return { ...ATTRIBUTES, tls };
}

const PEM = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----';

describe('IdentityProvider LDAP tls options', () => {
    it.each([
        ['an unknown protocol version', { minVersion: 'x' }],
        ['a protocol version below TLSv1.2', { maxVersion: 'TLSv1.1' }],
        ['a key the schema does not name', { host: '10.0.0.1' }],
        ['a non-boolean rejectUnauthorized', { rejectUnauthorized: 'false' }],
        ['a numeric ca', { ca: 1 }],
        ['an empty certificate entry', { ca: [''] }],
        ['an oversized ciphers list', { ciphers: 'a'.repeat(1025) }],
        ['a string', 'yes'],
        ['a number', 1],
        ['an array', []],
    ])('should reject %s', async (_label, tls) => {
        await expect(new IdentityProviderLDAPAttributesValidator().run(withTls(tls))).rejects.toThrow();
        expect(() => parseLdapTlsOptions(tls)).toThrow();
    });

    it.each([
        ['an empty object', {}],
        ['an empty servername and empty certificate lists', {
            servername: '',
            ca: [],
            cert: [],
            key: [],
        }],
        ['the validation switch and a version floor', { rejectUnauthorized: false, minVersion: 'TLSv1.2' }],
        ['certificate material', {
            ca: [PEM, PEM],
            cert: PEM,
            key: PEM,
            passphrase: 'secret',
            servername: 'ldap.example.com',
            maxVersion: 'TLSv1.3',
            ciphers: 'TLS_AES_256_GCM_SHA384',
        }],
    ])('should accept %s', async (_label, tls) => {
        const output = await new IdentityProviderLDAPAttributesValidator().run(withTls(tls));

        expect(output.tls).toEqual(tls);
        expect(parseLdapTlsOptions(tls)).toEqual(tls);
    });

    it('should accept null and an absent key', async () => {
        const withNull = await new IdentityProviderLDAPAttributesValidator().run(withTls(null));

        expect(withNull.tls).toBeNull();

        const absent = await new IdentityProviderLDAPAttributesValidator().run({ ...ATTRIBUTES });

        expect(absent).not.toHaveProperty('tls');

        expect(parseLdapTlsOptions(null)).toBeUndefined();
        expect(parseLdapTlsOptions(undefined)).toBeUndefined();
    });
});
