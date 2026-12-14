/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ManagerOptions } from 'socket.io-client';

export type ClientManagerTokenSyncFn = () => string | undefined;
export type ClientManagerTokenAsyncFn = () => Promise<string | undefined>;
export type ClientManagerTokenFn = ClientManagerTokenSyncFn | ClientManagerTokenAsyncFn;

export type ClientManagerAuth = Record<string, unknown>;
export type ClientManagerAuthFn = () => ClientManagerAuth | undefined | Promise<ClientManagerAuth | undefined>;

export type ClientManagerContext = {
    url: string,
    options?: Partial<ManagerOptions>,
    token?: string | ClientManagerTokenFn,
    /**
     * Answers the handshake auth object. Given, it replaces `{ token }`.
     */
    auth?: ClientManagerAuthFn
};
