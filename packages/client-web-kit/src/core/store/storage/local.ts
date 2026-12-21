/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { deserialize, serialize } from '@rapiq/core';
import type {
    IStoreStorageDriver,
    StoreStorageLocalDriverContext,
    StoreStorageName,
} from '../types.ts';

/**
 * The local storage key of a stored value. A `cookiePath` other than the
 * root is part of it, so two deployments under different paths of one
 * origin keep separate entries, as their cookies do.
 */
export function buildStoreStorageKey(
    name: StoreStorageName,
    cookiePrefix: string = '',
    cookiePath: string = '/',
) : string {
    const scope = cookiePath === '/' ? 'authup' : `authup:${cookiePath}`;

    return `${cookiePrefix}${scope}.${name}`;
}

/**
 * The browser's local storage, or nothing where there is none (a server
 * render), reading it is refused (a blocked or sandboxed storage throws
 * on access) or it takes no write.
 */
export function getLocalStorage() : Storage | undefined {
    try {
        if (typeof window === 'undefined' || !window.localStorage) {
            return undefined;
        }

        const storage = window.localStorage;
        const probe = 'authup.probe';

        storage.setItem(probe, '1');
        storage.removeItem(probe);

        return storage;
    } catch {
        return undefined;
    }
}

export class StoreStorageLocalDriver implements IStoreStorageDriver {
    protected context : StoreStorageLocalDriverContext;

    constructor(context: StoreStorageLocalDriverContext) {
        this.context = context;
    }

    key(name: StoreStorageName) : string {
        return buildStoreStorageKey(name, this.context.cookiePrefix, this.context.cookiePath);
    }

    get(name: StoreStorageName) : unknown {
        if (
            (name === CookieName.ACCESS_TOKEN || name === CookieName.ACCESS_TOKEN_EXPIRE_DATE) &&
            this.isAccessTokenExpired()
        ) {
            this.unset(CookieName.ACCESS_TOKEN);
            this.unset(CookieName.ACCESS_TOKEN_EXPIRE_DATE);

            return undefined;
        }

        const raw = this.read(name);

        return raw ? deserialize<unknown>(raw) : undefined;
    }

    set(name: StoreStorageName, value: unknown) : void {
        try {
            this.context.storage.setItem(this.key(name), serialize(value));
        } catch {
            // nothing stored (quota)
        }
    }

    unset(name: StoreStorageName) : void {
        try {
            this.context.storage.removeItem(this.key(name));
        } catch {
            // nothing removed
        }
    }

    protected read(name: StoreStorageName) : string | undefined {
        try {
            return this.context.storage.getItem(this.key(name)) || undefined;
        } catch {
            return undefined;
        }
    }

    // A cookie expires the access token through its max age. The local
    // storage keeps an entry for good, so the stored expire date decides.
    protected isAccessTokenExpired() : boolean {
        const raw = this.read(CookieName.ACCESS_TOKEN_EXPIRE_DATE);

        if (!raw) {
            return false;
        }

        const value : unknown = deserialize(raw);
        const time = typeof value === 'string' || typeof value === 'number' ?
            new Date(value).getTime() :
            NaN;

        return Number.isNaN(time) || time <= Date.now();
    }
}
