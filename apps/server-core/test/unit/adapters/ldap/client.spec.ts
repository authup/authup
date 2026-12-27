/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { LdapTlsOptions } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { EventEmitter } from 'node:events';
import type { AddressInfo, Socket } from 'node:net';
import { createServer } from 'node:net';
import process from 'node:process';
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

    unbind = vi.fn();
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

    it.each([
        ['a fraction below one', 0.5, 1],
        ['a fraction above one', 1500.2, 1501],
        ['zero', 0, 3000],
        ['null', null, 3000],
    ])('should hand the driver whole milliseconds for %s', (_label, timeout, expected) => {
        const { createClient } = mockDriver();

        const client = new LdapClient({
            url: 'ldap://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            timeout,
        });

        expect(client).toBeInstanceOf(LdapClient);
        expect(createClient).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            timeout: expected,
            connectTimeout: expected,
        }));
    });

    it('should release the driver when an unbind fails', async () => {
        const { driver } = mockDriver();

        driver.unbind.mockImplementation((callback: (error?: Error) => void) => callback(new Error('timeout')));

        const client = new LdapClient({ url: 'ldap://127.0.0.1:1', baseDn: 'dc=example,dc=com' });

        await expect(client.unbind()).rejects.toThrow('timeout');
        expect(driver.destroy).toHaveBeenCalledTimes(1);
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

    it('should start tls once per connection', async () => {
        const { driver } = mockDriver();

        driver.connected = true;
        // ldapjs refuses a second one on a secured connection
        driver.starttls
            .mockImplementationOnce((_options: unknown, _controls: unknown, done: (err: Error | null) => void) => done(null))
            .mockImplementation((_options: unknown, _controls: unknown, done: (err: Error | null) => void) => done(new Error('STARTTLS already in progress or active')));

        const client = new LdapClient({
            url: 'ldap://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            startTLS: true,
        });

        await client.connect();
        await expect(client.connect()).resolves.toBeUndefined();
        expect(driver.starttls).toHaveBeenCalledTimes(1);
    });

    it('should give up a tls handshake the server never answers', async () => {
        const { driver } = mockDriver();

        driver.connected = true;

        const client = new LdapClient({
            url: 'ldap://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            startTLS: true,
            timeout: 50,
        });

        await expect(client.connect()).rejects.toThrow('timed out');
        expect(driver.destroy).toHaveBeenCalled();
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

    it('should keep an error listener after a pending connect was rejected', async () => {
        const { driver } = mockDriver();
        const client = new LdapClient({ url: 'ldap://127.0.0.1:1', baseDn: 'dc=example,dc=com' });

        const connecting = client.connect();
        const first = new Error('first');

        driver.emit('error', first);

        await expect(connecting).rejects.toBe(first);
        expect(() => driver.emit('error', new Error('second'))).not.toThrow();
        expect(driver.listenerCount('error')).toEqual(1);
        expect(driver.destroy).toHaveBeenCalled();
    });

    it('should absorb an error raised before and after a connect', async () => {
        const { driver } = mockDriver();
        const client = new LdapClient({ url: 'ldap://127.0.0.1:1', baseDn: 'dc=example,dc=com' });

        expect(() => driver.emit('error', new Error('early'))).not.toThrow();
        expect(driver.destroy).toHaveBeenCalledTimes(1);

        await expect(client.connect()).rejects.toThrow('early');
        expect(driver.connect).not.toHaveBeenCalled();
    });

    it('should not rethrow when destroying the driver fails', () => {
        const { driver } = mockDriver();
        const client = new LdapClient({ url: 'ldap://127.0.0.1:1', baseDn: 'dc=example,dc=com' });

        driver.destroy.mockImplementation(() => {
            throw new Error('destroy failed');
        });

        expect(client).toBeInstanceOf(LdapClient);
        expect(() => driver.emit('error', new Error('late'))).not.toThrow();
    });

    it.each([
        ['the configured value', 1_500, 1_500],
        ['the default for an unset value', undefined, 3_000],
        ['the default for zero', 0, 3_000],
    ])('should dial and wait for a reply with %s', (_label, timeout, expected) => {
        const { createClient } = mockDriver();
        const client = new LdapClient({
            url: 'ldap://127.0.0.1:1',
            baseDn: 'dc=example,dc=com',
            timeout,
        });

        expect(client).toBeInstanceOf(LdapClient);
        expect(createClient).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            timeout: expected,
            connectTimeout: expected,
        }));
    });

    it('should end a bind a server never answers within the timeout and release the socket', async () => {
        const sockets : Socket[] = [];
        const server = createServer((socket) => {
            sockets.push(socket);
            socket.on('error', () => undefined);
            socket.resume();
        });

        await new Promise<void>((resolve) => {
            server.listen(0, '127.0.0.1', resolve);
        });

        try {
            const { port } = server.address() as AddressInfo;
            const client = new LdapClient({
                url: `ldap://127.0.0.1:${port}`,
                baseDn: 'dc=example,dc=com',
                timeout: 200,
            });

            await expect(client.bind('cn=admin,dc=example,dc=com', 'password')).rejects.toThrow();
            await client.unbind().catch(() => undefined);

            await vi.waitFor(() => {
                expect(sockets).toHaveLength(1);
                expect(sockets[0].destroyed || sockets[0].readableEnded).toBeTruthy();
            }, { timeout: 2_000 });
        } finally {
            for (const socket of sockets) {
                socket.destroy();
            }

            await new Promise<void>((resolve) => {
                server.close(() => resolve());
            });
        }
    }, 4_000);

    it('should reject a bind and survive a server that keeps sending an unparseable reply', async () => {
        const sockets : Socket[] = [];
        // half open: the server keeps writing after the client ended its side
        const server = createServer({ allowHalfOpen: true }, (socket) => {
            sockets.push(socket);
            socket.on('error', () => undefined);
            socket.once('data', () => {
                socket.write(Buffer.from([0x30, 0x80]));
                setTimeout(() => {
                    if (socket.writable) {
                        socket.write(Buffer.from([0x00]));
                    }
                }, 50);
            });
        });
        const uncaught : unknown[] = [];
        const record = (error: unknown) => {
            uncaught.push(error);
        };

        process.on('uncaughtException', record);

        await new Promise<void>((resolve) => {
            server.listen(0, '127.0.0.1', resolve);
        });

        try {
            const { port } = server.address() as AddressInfo;
            const client = new LdapClient({
                url: `ldap://127.0.0.1:${port}`,
                baseDn: 'dc=example,dc=com',
                timeout: 500,
            });

            await expect(client.bind('cn=admin,dc=example,dc=com', 'password')).rejects.toThrow();

            await new Promise<void>((resolve) => {
                setTimeout(resolve, 200);
            });

            expect(uncaught).toEqual([]);
            await expect(client.bind('cn=admin,dc=example,dc=com', 'password')).rejects.toThrow();
        } finally {
            process.off('uncaughtException', record);

            for (const socket of sockets) {
                socket.destroy();
            }

            await new Promise<void>((resolve) => {
                server.close(() => resolve());
            });
        }
    }, 4_000);
});
