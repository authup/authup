/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ManagerOptions, Socket } from 'socket.io-client';
import { Manager } from 'socket.io-client';
import type { CTSEvents, DefaultEvents, STCEvents } from '../../types.ts';
import { cleanDoubleSlashes } from '../../utils/index.ts';
import type { ClientManagerAuthFn, ClientManagerContext, ClientManagerTokenFn } from './types.ts';
import { isDisconnectDescription, toClientManagerTokenAsyncFn } from './utils.ts';

export class ClientManager<
    ListenEvents extends DefaultEvents = STCEvents,
    EmitEvents extends DefaultEvents = CTSEvents,
> {
    protected manager : Manager<ListenEvents, EmitEvents>;

    protected sockets: Map<string, Socket<ListenEvents, EmitEvents>>;

    protected tokenFn : ClientManagerTokenFn;

    protected authFn : ClientManagerAuthFn;

    constructor(ctx: ClientManagerContext) {
        this.sockets = new Map();

        const url = new URL(ctx.url);
        const baseURL = `${url.protocol}//${url.host}`;

        const options : Partial<ManagerOptions> = { ...(ctx.options || {}) };

        if (options.path) {
            if (url.pathname.endsWith(options.path)) {
                options.path = url.pathname;
            } else if (url.pathname !== '/') {
                options.path = cleanDoubleSlashes(url.pathname + options.path);
            }
        } else if (url.pathname.endsWith('/socket.io')) {
            options.path = url.pathname;
        } else if (url.pathname !== '/') {
            options.path = cleanDoubleSlashes(`${url.pathname}/socket.io`);
        }

        this.manager = new Manager(baseURL, {
            autoConnect: false,
            ...options,
        });

        this.tokenFn = toClientManagerTokenAsyncFn(ctx.token);
        this.authFn = ctx.auth ?? (async () => ({ token: await this.tokenFn() }));
    }

    get options() {
        return this.manager.opts;
    }

    async connect(namespace = '/') : Promise<Socket<ListenEvents, EmitEvents>> {
        const socket = this.inject(namespace);

        if (socket.connected) {
            return socket;
        }

        return new Promise((resolve, reject) => {
            socket.once('connect', () => {
                resolve(socket);
            });

            socket.once('connect_error', (err) => {
                reject(err);
            });

            socket.connect();
        });
    }

    async disconnect(namespace = '/') : Promise<void> {
        const socket = this.inject(namespace);

        if (!socket.connected) {
            return;
        }

        await new Promise<void>((resolve, reject) => {
            socket.once('disconnect', (
                reason,
                description,
            ) => {
                if (reason === 'io client disconnect') {
                    resolve();

                    return;
                }

                if (isDisconnectDescription(description)) {
                    reject(new Error(description.description));

                    return;
                }

                reject(description);
            });

            socket.disconnect();
        });
    }

    async reconnect(namespace = '/') : Promise<Socket<ListenEvents, EmitEvents>> {
        await this.disconnect(namespace);

        return new Promise((resolve, reject) => {
            setTimeout(() => {
                this.connect(namespace)
                    .then((socket) => resolve(socket))
                    .catch((err) => reject(err));
            });
        });
    }

    async reconnectAll() : Promise<Socket<ListenEvents, EmitEvents>[]> {
        const keys = this.sockets.keys();
        const promises : Promise<Socket<ListenEvents, EmitEvents>>[] = [];

        while (true) {
            const key = keys.next();

            if (key.done) {
                break;
            }

            promises.push(this.reconnect(key.value));
        }

        return Promise.all(promises);
    }

    inject(namespace = '/') : Socket<ListenEvents, EmitEvents> {
        let socket = this.sockets.get(namespace);

        if (socket) {
            return socket;
        }

        socket = this.manager.socket(namespace, {
            auth: (cb: CallableFunction) => {
                Promise.resolve()
                    .then(() => this.authFn())
                    .then((auth) => {
                        cb(auth);
                    })
                    .catch(() => cb());
            },
        });

        this.sockets.set(namespace, socket);

        return socket;
    }

    eject(namespace = '/') {
        const socket = this.sockets.get(namespace);

        if (!socket) {
            return;
        }

        socket.disconnect();
        this.sockets.delete(namespace);
    }
}
