/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { describe, expect, it } from 'vitest';
import { ValidatorGroup } from '@authup/kit';
import { readIssues } from '../../utils/issues.ts';
import {
    ClientIssueCode,
    ClientSecretMode,
    ClientSecretRotateValidator,
    ClientValidator,
    getClientSecretMode,
} from '../../../src/index.ts';

describe('ClientValidator redirect patterns', () => {
    const validator = new ClientValidator();

    it('should accept http(s) and custom-scheme patterns', async () => {
        const output = await validator.run({
            redirectUri: 'https://*.example.com/**,myapp://cb',
            postLogoutRedirectUri: 'https://app.example.com/**',
        }, { group: ValidatorGroup.UPDATE });

        expect(output.redirectUri).toEqual('https://*.example.com/**,myapp://cb');
        expect(output.postLogoutRedirectUri).toEqual('https://app.example.com/**');
    });

    it.each([
        ['redirectUri'],
        ['postLogoutRedirectUri'],
    ])('should reject a %s pattern carrying userinfo', async (key) => {
        await expect(validator.run({ [key]: 'https://app.example.com/**,https://user:secret@app.example.com/**' }, { group: ValidatorGroup.UPDATE })).rejects.toThrow();
    });

    it.each([
        ['redirectUri'],
        ['postLogoutRedirectUri'],
    ])('should reject a %s pattern with a script-capable scheme', async (key) => {
        await expect(validator.run({ [key]: 'https://app.example.com/**,javascript:alert(document.cookie)//' }, { group: ValidatorGroup.UPDATE })).rejects.toThrow();
    });
});

describe('ClientValidator backchannelLogoutUri', () => {
    const validator = new ClientValidator();

    it('should accept one https endpoint', async () => {
        const output = await validator.run({ backchannelLogoutUri: 'https://app.example.com/logout' }, { group: ValidatorGroup.UPDATE });

        expect(output.backchannelLogoutUri).toEqual('https://app.example.com/logout');
    });

    it('should accept a query string carrying a comma (a single URL is never split)', async () => {
        const value = 'https://app.example.com/logout?tenants=a,b';
        const output = await validator.run({ backchannelLogoutUri: value }, { group: ValidatorGroup.UPDATE });

        expect(output.backchannelLogoutUri).toEqual(value);
    });

    it('should accept null (no push)', async () => {
        const output = await validator.run({ backchannelLogoutUri: null }, { group: ValidatorGroup.UPDATE });

        expect(output.backchannelLogoutUri).toBeNull();
    });

    it('should accept a value at the column length (2000)', async () => {
        const value = 'https://app.example.com/'.padEnd(2000, 'a');
        const output = await validator.run({ backchannelLogoutUri: value }, { group: ValidatorGroup.UPDATE });

        expect(output.backchannelLogoutUri).toEqual(value);
    });

    it.each([
        ['a wildcard', 'https://*.example.com/logout'],
        // the column is varchar(2000); the driver would reject this as a 500
        ['a value longer than the column (2000)', `https://app.example.com/${'a'.repeat(2000)}`],
        // a pasted pattern list parses as ONE URL with the comma in its path
        ['a comma separated list', 'https://app.example.com/logout,https://alt.example.com/logout'],
        ['userinfo', 'https://user:secret@app.example.com/logout'],
        ['a custom scheme', 'myapp://logout'],
        // eslint-disable-next-line no-script-url -- the scheme under test
        ['a script-capable scheme', 'javascript:alert(document.cookie)//'],
    ])('should reject %s', async (_label, value) => {
        await expect(validator.run({ backchannelLogoutUri: value }, { group: ValidatorGroup.UPDATE })).rejects.toThrow();
    });
});

describe('ClientValidator issue codes', () => {
    const validator = new ClientValidator();

    it.each([
        ['redirectUri', 'https://app.example.com/**,myapp://cb,javascript:alert(1)//', ClientIssueCode.REDIRECT_URI_SCHEME_UNSAFE],
        ['redirectUri', 'https://**.example.com/**', ClientIssueCode.REDIRECT_URI_HOST_GLOBSTAR],
        ['redirectUri', 'https://user:secret@app.example.com/**', ClientIssueCode.URL_USERINFO],
        ['postLogoutRedirectUri', 'https://**.example.com/**', ClientIssueCode.REDIRECT_URI_HOST_GLOBSTAR],
        ['postLogoutRedirectUri', 'https://user:secret@app.example.com/**', ClientIssueCode.URL_USERINFO],
        ['backchannelLogoutUri', 'myapp://logout', ClientIssueCode.BACKCHANNEL_LOGOUT_URI_SCHEME_UNSUPPORTED],
        ['backchannelLogoutUri', 'https://user:secret@app.example.com/logout', ClientIssueCode.URL_USERINFO],
        ['backchannelLogoutUri', 'https://*.example.com/logout', ClientIssueCode.BACKCHANNEL_LOGOUT_URI_PATTERN],
        ['backchannelLogoutUri', 'https://app.example.com/logout,https://alt.example.com/logout', ClientIssueCode.BACKCHANNEL_LOGOUT_URI_LIST],
    ])('should reject %s %s with its own code', async (key, value, code) => {
        const issues = await readIssues(validator.run({ [key]: value }, { group: ValidatorGroup.UPDATE }));

        expect(issues).toEqual([{ code, path: [key] }]);
    });
});

describe('ClientSecretRotateValidator', () => {
    const validator = new ClientSecretRotateValidator();

    it('should accept an empty body (server generates, mode unchanged)', async () => {
        const output = await validator.run({});

        expect(output).toEqual({});
    });

    it('should accept a plaintext secret and a storage mode', async () => {
        const output = await validator.run({ secret: 'start1234', mode: ClientSecretMode.HASHED });

        expect(output).toEqual({ secret: 'start1234', mode: 'hashed' });
    });

    it('should reject an unknown storage mode', async () => {
        const input: Record<string, unknown> = { mode: 'plaintext' };

        await expect(validator.run(input)).rejects.toThrow();
    });

    it('should reject a secret shorter than three characters', async () => {
        await expect(validator.run({ secret: 'ab' })).rejects.toThrow();
    });
});

describe('getClientSecretMode', () => {
    it.each([
        [{ secretHashed: false, secretEncrypted: false }, ClientSecretMode.PLAIN],
        [{ secretHashed: true, secretEncrypted: false }, ClientSecretMode.HASHED],
        [{ secretHashed: false, secretEncrypted: true }, ClientSecretMode.ENCRYPTED],
    ])('should derive the mode from the two storage flags (%o)', (flags, expected) => {
        expect(getClientSecretMode(flags)).toEqual(expected);
    });
});
