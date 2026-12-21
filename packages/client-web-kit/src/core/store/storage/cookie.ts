/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    IStoreStorageDriver,
    StoreStorageCookieDriverContext,
    StoreStorageName,
    StoreStorageSetOptions,
} from '../types.ts';

export class StoreStorageCookieDriver implements IStoreStorageDriver {
    protected context : StoreStorageCookieDriverContext;

    constructor(context: StoreStorageCookieDriverContext) {
        this.context = context;
    }

    get(name: StoreStorageName) : unknown {
        return this.context.cookieGet(name);
    }

    set(name: StoreStorageName, value: unknown, options?: StoreStorageSetOptions) : void {
        this.context.cookieSet(name, value, options ?
            { maxAge: options.maxAge, ...this.context.cookieOptions } :
            this.context.cookieOptions);
    }

    unset(name: StoreStorageName) : void {
        this.context.cookieUnset(name, { path: this.context.cookiePath });
    }
}
