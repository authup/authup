/*
 * Copyright (c) 2023.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { CookieName } from '@authup/core-http-kit';
import type {
    CookieGetFn,
    CookieOptions,
    CookieSetFn,
    CookieUnsetFn,
} from '../../../types.ts';

/**
 * What the store keeps across page loads: the cookie names plus the last
 * known user.
 */
export type StoreStorageName = `${CookieName}` | 'user';

/**
 * Where a value is kept: `none` for a value that is not stored at all
 * (the tokens in cookie-session mode, a local storage value during a
 * server render).
 */
export type StoreStorageMedium = 'cookie' | 'local' | 'none';

export type StoreStorageSetOptions = {
    /**
     * Seconds a cookie lives. The local storage has no expiry.
     */
    maxAge?: number
};

/**
 * One medium the store keeps values in.
 */
export interface IStoreStorageDriver {
    get(name: StoreStorageName): unknown;
    set(name: StoreStorageName, value: unknown, options?: StoreStorageSetOptions): void;
    unset(name: StoreStorageName): void;
}

export type StoreStorageCookieDriverContext = {
    /**
     * The normalized cookie path.
     */
    cookiePath: string,
    /**
     * The cookie functions, already applying the prefix.
     */
    cookieGet: CookieGetFn,
    cookieSet: CookieSetFn,
    cookieUnset: CookieUnsetFn,
    cookieOptions: CookieOptions
};

export type StoreStorageLocalDriverContext = {
    storage: Storage,
    cookiePrefix: string,
    /**
     * The normalized cookie path, part of the key when it is not the root.
     */
    cookiePath: string
};

export type StoreStorageNameResolver = (name: StoreStorageName) => StoreStorageMedium;

export type StoreStorageNameResolverContext = {
    ssr: boolean,
    cookieSession: boolean,
    /**
     * Whether the browser has a usable local storage.
     */
    local: boolean
};

export type StoreStorageContext = {
    drivers: {
        cookie: IStoreStorageDriver,
        local?: IStoreStorageDriver
    },
    resolve: StoreStorageNameResolver
};

export type StoreStorage = IStoreStorageDriver & {
    /**
     * Where the value is kept, `none` when its driver is missing.
     */
    medium: StoreStorageNameResolver
};
