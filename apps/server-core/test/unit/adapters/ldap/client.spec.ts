/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { LdapTlsOptions } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { EventEmitter } from 'node:events';
import type { Client } from 'ldapjs';
import ldap from 'ldapjs';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { LdapClient } from '../../../../src/adapters/shared/ldap/index.ts';

class FakeDriver extends EventEmitter {
    connected = false;

    connect = vi.fn();

    destroy = vi.fn();

    starttls = vi.fn();
}

function mockDriver() {
    const driver = new FakeDriver();
    const createClient = vi.spyOn(ldap, 'createClient').mockReturnValue(driver as unknown as Client);

    return { driver, createClient };
}

describe('adapters/ldap client', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        ['an unknown protocol version', { minVersion: 'x' }],
        ['a key the schema does not name', { host: '10.0.0.1' }],
        ['a string', 'x'],
    ])('should refuse a tls value carrying %s before a driver exists', (_label, tls) => {
        const { createClient } = mockDriver();

        expect(() => new LdapClient({
            url: 'ldaps://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            tls: tls as never,
        })).toThrow(ValidationError);
        expect(createClient).not.toHaveBeenCalled();
    });

    it('should hand a valid tls value to the driver unchanged', () => {
        const { createClient } = mockDriver();
        const tls : LdapTlsOptions = { rejectUnauthorized: false, minVersion: 'TLSv1.2' };

        const client = new LdapClient({
            url: 'ldaps://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            tls,
        });

        expect(client).toBeInstanceOf(LdapClient);
        expect(createClient).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tlsOptions: tls }));
    });

    it('should start tls with the parsed value', async () => {
        const { driver } = mockDriver();
        const tls : LdapTlsOptions = { rejectUnauthorized: false };

        driver.connected = true;
        driver.starttls.mockImplementation((_options: unknown, _controls: unknown, done: (err: Error | null) => void) => done(null));

        const client = new LdapClient({
            url: 'ldap://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            startTLS: true,
            tls,
        });

        await client.connect();

        expect(driver.starttls).toHaveBeenCalledExactlyOnceWith(tls, null, expect.any(Function));
    });

    it('should treat a null tls value as none', () => {
        const { createClient } = mockDriver();

        expect(() => new LdapClient({
            url: 'ldap://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            tls: null,
        })).not.toThrow();
        expect(createClient).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tlsOptions: undefined }));
    });
});
