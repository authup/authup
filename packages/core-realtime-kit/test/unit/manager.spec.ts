/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { ClientManager } from '../../src/index.ts';
import type { CTSEvents, STCEvents, STSEvents } from '../../src/index.ts';

describe('src/manager', () => {
    let server : Server<CTSEvents, STCEvents, STSEvents>;
    let port : number;
    let handshakes : Record<string, unknown>[];

    beforeAll(async () => {
        const httpServer = createServer();

        server = new Server(httpServer);
        handshakes = [];
        server.use((socket, next) => {
            handshakes.push(socket.handshake.auth);

            setTimeout(() => {
                socket.emit('token', socket.handshake.auth.token);
            });

            next();
        });

        return new Promise<void>((resolve) => {
            httpServer.listen(() => {
                port = (httpServer.address() as AddressInfo).port;

                resolve();
            });
        });
    });

    afterAll(() => {
        server.close();
    });

    it('should accept different url + path combinations', () => {
        let manager = new ClientManager({ url: `http://localhost:${port}` });

        expect(manager.options.path).toEqual('/socket.io');

        manager = new ClientManager({ url: `http://localhost:${port}/api/` });
        expect(manager.options.path).toEqual('/api/socket.io');

        manager = new ClientManager({
            url: `http://localhost:${port}/api/socket.io`,
            options: { path: '/socket.io' },
        });
        expect(manager.options.path).toEqual('/api/socket.io');

        manager = new ClientManager({ url: `http://localhost:${port}/api/socket.io` });
        expect(manager.options.path).toEqual('/api/socket.io');

        manager = new ClientManager({
            url: `http://localhost:${port}/api/socket.io`,
            options: { path: '/socket.jo' },
        });
        expect(manager.options.path).toEqual('/api/socket.io/socket.jo');
    });

    it('should connect to server', async () => {
        const manager = new ClientManager({ url: `http://localhost:${port}` });
        const socket = await manager.connect();

        expect(socket.connected).toBeTruthy();

        await manager.disconnect();
        expect(socket.connected).toBeFalsy();
    });

    it('should inject and eject', () => {
        const manager = new ClientManager({ url: `http://localhost:${port}` });
        const socket = manager.inject();

        expect(socket.connected).toBeFalsy();

        manager.eject();
    });

    it('should reconnect', async () => {
        const manager = new ClientManager({ url: `http://localhost:${port}` });

        const socket = await manager.connect();

        expect(socket.connected).toBeTruthy();

        socket.disconnect();
        expect(socket.connected).toBeFalsy();

        await manager.reconnectAll();

        expect(socket.connected).toBeTruthy();
        socket.disconnect();
    });

    it('should connect with token', async () => {
        const manager = new ClientManager({
            url: `http://localhost:${port}`,
            token: () => Promise.resolve('foo-bar-baz'),
        });

        const socket = manager.inject();
        const token = new Promise<string>((resolve) => {
            socket.once('token', resolve);
        });

        await manager.connect();

        expect(await token).toEqual('foo-bar-baz');

        socket.disconnect();
    });

    it('should send the handshake auth object of the caller instead of the token', async () => {
        const manager = new ClientManager({
            url: `http://localhost:${port}`,
            token: 'foo-bar-baz',
            auth: () => Promise.resolve({ seatToken: 'seat' }),
        });

        const socket = await manager.connect();

        expect(handshakes.at(-1)).toEqual({ seatToken: 'seat' });

        socket.disconnect();
    });

    it('should connect without a handshake auth object when the auth function throws', async () => {
        const manager = new ClientManager({
            url: `http://localhost:${port}`,
            auth: () => {
                throw new Error('no seat');
            },
        });

        const socket = await manager.connect();

        expect(socket.connected).toBeTruthy();
        expect(handshakes.at(-1)).toEqual({});

        socket.disconnect();
    });
});
