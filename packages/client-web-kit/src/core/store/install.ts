/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { isObject } from '@authup/kit';
import { useCookies } from '@vueuse/integrations/useCookies';
import { defineStore } from 'pinia';
import type { App } from 'vue';
import type {
    CookieGetFn,
    CookieOptions,
    CookieSetFn,
    CookieUnsetFn,
} from '../../types.ts';
import { STORE_ID } from './constants.ts';
import { buildShadowingCookiePaths, normalizeCookiePath } from './cookie-path.ts';
import { createStore } from './create.ts';
import { StoreDispatcherEventName, createStoreDispatcher, provideStoreDispatcher } from './dispatcher/index.ts';
import { hasStoreFactory, provideStoreFactory } from './singleton.ts';
import {
    STORE_STORAGE_USER_NAME,
    StoreStorageCookieDriver,
    StoreStorageLocalDriver,
    createStoreStorage,
    createStoreStorageNameResolver,
    getLocalStorage,
    isStoreStorageNameRendered,
    toStoredUser,
} from './storage/index.ts';
import type { StoreStorageName, StoreStorageSetOptions } from './storage/index.ts';
import type { StoreInstallOptions } from './types.ts';

/**
 * Run the callback once the app has mounted, which for a server-rendered
 * app is when its markup is hydrated (a root that suspends excepted).
 */
function onAppMounted(app: App, callback: () => void) {
    const { mount } = app;

    app.mount = (...args) => {
        const instance = mount(...args);

        callback();

        return instance;
    };
}

export function installStore(app: App, options: StoreInstallOptions = {}) {
    if (hasStoreFactory(app)) {
        return;
    }

    const storeDispatcher = createStoreDispatcher();

    provideStoreDispatcher(storeDispatcher, app);

    let cookieGet : CookieGetFn;

    if (options.cookieGet) {
        cookieGet = options.cookieGet;
    } else {
        const cookies = useCookies();

        cookieGet = cookies.get;
    }

    let cookieSet: CookieSetFn;

    if (options.cookieSet) {
        cookieSet = options.cookieSet;
    } else {
        const cookies = useCookies();

        cookieSet = cookies.set;
    }

    let cookieUnset : CookieUnsetFn;

    if (options.cookieUnset) {
        cookieUnset = options.cookieUnset;
    } else if (options.cookieSet) {
        cookieUnset = (key: string, opts: CookieOptions) => {
            (options.cookieSet as CookieSetFn)(key, null, opts);
        };
    } else {
        const cookies = useCookies();

        cookieUnset = cookies.remove;
    }

    // Applied here once, so no reader or writer below can leave it out: a
    // prefix on the write but not on the read is a session never hydrated.
    const cookiePrefix = options.cookiePrefix ?? '';

    if (cookiePrefix) {
        const get = cookieGet;
        const set = cookieSet;
        const unset = cookieUnset;

        cookieGet = (key) => get(`${cookiePrefix}${key}`);
        cookieSet = (key, value, opts) => set(`${cookiePrefix}${key}`, value, opts);
        cookieUnset = (key, opts) => unset(`${cookiePrefix}${key}`, opts);
    }

    // Written explicitly, because a cookie stored without a `Path` takes the
    // browser's default-path: the directory of the writing document. The
    // account console at `/console/account` and the hosted auth pages at `/` are one
    // origin sharing one session under one set of cookie names, so the
    // implicit paths gave them two shadowing sets that expire independently.
    const cookiePath = normalizeCookiePath(options.cookiePath);

    // The stored values are bearer credentials, so an https document never
    // lets them ride a plaintext request to the same host. A server render has
    // no window to ask, so its host says so through `cookieSecure`.
    const cookieSecure = options.cookieSecure ??
        (typeof window !== 'undefined' && window.location?.protocol === 'https:');
    const cookieOptions : CookieOptions = {
        path: cookiePath,
        sameSite: 'lax',
        ...(cookieSecure ? { secure: true } : {}),
    };

    /**
     * Drop the copies written before the path was pinned.
     *
     * Those sit on the browser's default-path for the writing document
     * (RFC 6265 5.1.4): `/console/account` for the account console. A pinned write
     * does not overwrite them, and they WIN the read, because
     * `document.cookie` lists the longer path first and the parser keeps the
     * first match. Hydration would then persist what they hold back onto the
     * pinned path, replacing a live refresh token with a stale one, which the
     * next refresh replays into family revocation. So they are cleared once,
     * before reading, and the browser falls back to the pinned session (or to
     * signed out, if that one already lapsed).
     *
     * Cleared is every path a cookie could sit on and still reach this
     * document, which by the RFC 6265 5.2.4 path-match is each `/`-boundary
     * prefix of the current path PLUS that path itself. The last part is not
     * redundant: `/console/account` serves the console too, and a copy written
     * from `/console/account/password` sits on exactly `/console/account`,
     * matching it. A `cookiePath` given with a trailing slash is cleared in
     * that raw form too, since its copies are longer than the normalized path
     * and win the read below it. Only the store's own names are touched, and
     * never on the pinned path.
     *
     * Only the kit's own writer ever left such copies, so a host supplying
     * `cookieSet` or `cookieUnset` skips this unless it opts in: its store may
     * keep no paths at all, and then any of these unsets deletes the session.
     */
    const dropShadowingCookies = () => {
        const enabled = options.cookieShadowCleanup ??
            (!options.cookieSet && !options.cookieUnset);

        if (!enabled) {
            return;
        }

        const pathname = typeof window === 'undefined' ?
            undefined :
            window.location?.pathname;

        if (typeof pathname !== 'string') {
            return;
        }

        const paths = buildShadowingCookiePaths(pathname, cookiePath);

        const raw = options.cookiePath?.trim();

        if (raw && raw !== cookiePath && raw.startsWith('/')) {
            paths.push(raw);
        }

        for (const path of paths) {
            for (const key of Object.values(CookieName)) {
                cookieUnset(key, { path });
            }
        }
    };

    const ssr = options.ssr ?? true;

    const localStorage = getLocalStorage();
    const localDriver = localStorage ?
        new StoreStorageLocalDriver({
            storage: localStorage,
            cookiePrefix,
            cookiePath,
        }) :
        undefined;

    const storage = createStoreStorage({
        drivers: {
            cookie: new StoreStorageCookieDriver({
                cookiePath,
                cookieGet,
                cookieSet,
                cookieUnset,
                cookieOptions,
            }),
            local: localDriver,
        },
        resolve: createStoreStorageNameResolver({
            ssr,
            cookieSession: !!options.cookieSession,
            local: !!localDriver,
        }),
    });

    const storeFactory = defineStore(
        STORE_ID,
        () => createStore({
            baseURL: options.baseURL,
            httpClient: options.httpClient,
            dispatcher: storeDispatcher,
            cookieSession: options.cookieSession,
            preferences: options.preferences,
            cookiePrefix: options.cookiePrefix,
            timeout: options.timeout,
            // Cookie mode holds no token pair to adopt.
            readStored: options.cookieSession ? undefined : (name) => storage.get(name),
        }),
    );

    const store = storeFactory(options.pinia);

    // Assigned directly rather than through the store's emitting setters:
    // the values come FROM the storage, so there is nothing to write back, and
    // the authentication hook syncs from the refs when it installs.
    const hydrateStore = () => {
        // What a server render read is carried in the pinia payload and not
        // read again; what only the browser holds is.
        const rendered = store.cookiesRead;

        store.cookiesRead = true;

        for (const name of Object.values(CookieName)) {
            if (rendered && isStoreStorageNameRendered(name, ssr)) {
                continue;
            }

            const value = storage.get(name);

            if (!value) {
                continue;
            }

            switch (name) {
                case CookieName.ACCESS_TOKEN:
                    if (typeof value === 'string' && !store.accessToken) {
                        store.accessToken = value;
                    }

                    break;
                case CookieName.ACCESS_TOKEN_EXPIRE_DATE:
                    if (
                        !store.accessTokenExpireDate &&
                        (typeof value === 'string' || typeof value === 'number' || value instanceof Date)
                    ) {
                        store.accessTokenExpireDate = new Date(value);
                    }

                    break;
                case CookieName.REFRESH_TOKEN:
                    if (typeof value === 'string' && !store.refreshToken) {
                        store.refreshToken = value;
                    }

                    break;
                case CookieName.ID_TOKEN:
                    if (typeof value === 'string' && !store.idToken) {
                        store.idToken = value;
                    }

                    break;
                case CookieName.REALM_MANAGEMENT:
                    if (
                        !store.realmManagement &&
                        isObject(value) &&
                        typeof value.id === 'string' &&
                        typeof value.name === 'string'
                    ) {
                        store.setRealmManagement({
                            id: value.id,
                            name: value.name,
                            ...(typeof value.displayName === 'string' ? { displayName: value.displayName } : {}),
                        });
                    }

                    break;
            }
        }
    };

    const maxAgeFn = () => {
        if (!store.accessTokenExpireDate) {
            return undefined;
        }

        return Math.floor(
            Math.max(1000, new Date(`${store.accessTokenExpireDate}`).getTime() - Date.now()) /
            1000,
        );
    };

    const write = (name: StoreStorageName, value: unknown, setOptions?: StoreStorageSetOptions) => {
        if (value) {
            storage.set(name, value, setOptions);
        } else {
            storage.unset(name);
        }
    };

    // In cookie mode the storage keeps no token, see TOKEN_NAMES there.
    storeDispatcher.on(
        StoreDispatcherEventName.ACCESS_TOKEN_EXPIRE_DATE_UPDATED,
        (input) => write(CookieName.ACCESS_TOKEN_EXPIRE_DATE, input, { maxAge: maxAgeFn() }),
    );

    storeDispatcher.on(
        StoreDispatcherEventName.ACCESS_TOKEN_UPDATED,
        (input) => write(CookieName.ACCESS_TOKEN, input, { maxAge: maxAgeFn() }),
    );

    storeDispatcher.on(
        StoreDispatcherEventName.REFRESH_TOKEN_UPDATED,
        (input) => write(CookieName.REFRESH_TOKEN, input),
    );

    storeDispatcher.on(
        StoreDispatcherEventName.ID_TOKEN_UPDATED,
        (input) => write(CookieName.ID_TOKEN, input),
    );

    storeDispatcher.on(
        StoreDispatcherEventName.REALM_MANAGEMENT_UPDATED,
        (input) => write(CookieName.REALM_MANAGEMENT, input),
    );

    storeDispatcher.on(
        StoreDispatcherEventName.USER_UPDATED,
        (input) => write(STORE_STORAGE_USER_NAME, input),
    );

    // Cookie-only, so not for an app that keeps no cookies.
    if (ssr) {
        dropShadowingCookies();
    }

    hydrateStore();

    // The hydrated refresh token was read from the storage (here or by the
    // server render): noted now, a logout in another tab before the first
    // resolve is recognized too.
    if (store.refreshToken) {
        store.observeStoredRefreshToken();
    }

    if (storage.medium(STORE_STORAGE_USER_NAME) === 'local') {
        if (!store.accessToken && !store.refreshToken) {
            storage.unset(STORE_STORAGE_USER_NAME);
        } else {
            // The last known user, shown while the session resolves.
            const seedUser = () => {
                if (store.user || (!store.accessToken && !store.refreshToken)) {
                    return;
                }

                const stored = toStoredUser(storage.get(STORE_STORAGE_USER_NAME));

                if (stored) {
                    store.seedUser(stored);
                }
            };

            // Server-rendered markup holds no such user, so with `ssr` it
            // is shown only once that markup is hydrated.
            if (!ssr) {
                seedUser();
            } else if (options.onHydrated) {
                options.onHydrated(seedUser);
            } else {
                onAppMounted(app, seedUser);
            }
        }
    }

    // Another tab may have signed out while this one was in the background:
    // the store compares what it holds against the stored session when it
    // resolves. Cookie mode holds nothing to compare.
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !options.cookieSession) {
        const resolve = () => {
            store.resolve().catch(() => { /* reported to whoever resolves next */ });
        };

        const check = () => {
            if (document.visibilityState === 'visible') {
                resolve();
            }
        };

        // The local storage, unlike a cookie, tells the other tabs of a change.
        const refreshTokenKey = localDriver && storage.medium(CookieName.REFRESH_TOKEN) === 'local' ?
            localDriver.key(CookieName.REFRESH_TOKEN) :
            undefined;

        const checkStorage = (event: StorageEvent) => {
            // no key: the whole storage was cleared
            if (event.key === null || event.key === refreshTokenKey) {
                resolve();
            }
        };

        document.addEventListener('visibilitychange', check);
        window.addEventListener('focus', check);

        if (refreshTokenKey) {
            window.addEventListener('storage', checkStorage);
        }

        app.onUnmount(() => {
            document.removeEventListener('visibilitychange', check);
            window.removeEventListener('focus', check);
            window.removeEventListener('storage', checkStorage);
        });
    }

    provideStoreFactory(storeFactory, app);
}
