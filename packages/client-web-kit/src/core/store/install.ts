/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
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
import type { StoreInstallOptions } from './types.ts';
import { buildUserStorageKey, readStoredUser, writeStoredUser } from './user-storage.ts';

export function installStore(app: App, options: StoreInstallOptions = {}) {
    if (hasStoreFactory(app)) {
        return;
    }

    const storeDispatcher = createStoreDispatcher();

    provideStoreDispatcher(storeDispatcher, app);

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
            readCookie: options.cookieSession ? undefined : (key) => cookieGet(key),
        }),
    );

    let cookieGet : CookieGetFn;

    if (options.cookieGet) {
        cookieGet = options.cookieGet;
    } else {
        const cookies = useCookies();

        cookieGet = cookies.get;
    }

    const store = storeFactory(options.pinia);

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

    /**
     * The cookies holding a token pair. Cookie mode (plan 088) neither reads
     * nor writes them.
     *
     * NOT reading them is the whole of finding 1: the hosted auth pages write
     * these names at the same path on the same origin, so seeding them gave
     * the console a bearer, and header-wins precedence meant the session
     * cookie was never consulted — the cookie path would have been unreachable
     * on its own happy path. The authentication hook stays installed (it is
     * inert without an access token, and `installHTTPClient` throws when it
     * was never provided).
     *
     * NOT writing them matters just as much: those cookies are the hosted auth
     * console's lingering SSO session, which `prompt=none` and
     * `prompt=select_account` depend on for every other RP on the origin. A
     * console `logout()` clears every token ref, so with the listeners
     * attached it would clear those cookies as a side effect. The console does
     * not write them.
     *
     * Scoped precisely, because the wider claim would be wrong: this is about
     * the COOKIES, not the session behind them. A deliberate sign-out does end
     * the session row, and since the authorize flow reuses the bearer session
     * (#3191 session continuity) that row IS the hosted page's session, so
     * signing out of the account console signs the browser out of the IdP.
     * That is the intended semantic on the IdP's own origin. What it leaves
     * behind is stale token cookies naming a deleted row: they fail at the API
     * (the middleware checks the session), so the state self-heals, and
     * `/token/introspect` reporting them `active` in the meantime is its
     * documented jti+exp contract rather than a session check.
     */
    const TOKEN_COOKIE_NAMES : string[] = [
        CookieName.ACCESS_TOKEN,
        CookieName.ACCESS_TOKEN_EXPIRE_DATE,
        CookieName.REFRESH_TOKEN,
        CookieName.ID_TOKEN,
    ];

    const isTokenCookie = (key: string) => options.cookieSession &&
        TOKEN_COOKIE_NAMES.includes(key);

    // Assigned directly rather than through the store's emitting setters:
    // the values come FROM the cookies, so there is nothing to write back, and
    // the authentication hook syncs from the refs when it installs.
    const readCookies = () => {
        if (store.cookiesRead) {
            return;
        }

        store.cookiesRead = true;

        for (const key of Object.values(CookieName)) {
            if (isTokenCookie(key)) {
                continue;
            }

            const value = cookieGet(key);

            if (!value) {
                continue;
            }

            switch (key) {
                case CookieName.ACCESS_TOKEN:
                    if (!store.accessToken) {
                        store.accessToken = value;
                    }

                    break;
                case CookieName.ACCESS_TOKEN_EXPIRE_DATE:
                    if (!store.accessTokenExpireDate) {
                        store.accessTokenExpireDate = new Date(value);
                    }

                    break;
                case CookieName.REFRESH_TOKEN:
                    if (!store.refreshToken) {
                        store.refreshToken = value;
                    }

                    break;
                case CookieName.ID_TOKEN:
                    if (!store.idToken) {
                        store.idToken = value;
                    }

                    break;
                case CookieName.REALM_MANAGEMENT:
                    if (!store.realmManagement) {
                        store.setRealmManagement(value);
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

    // Skipped entirely in cookie mode — see TOKEN_COOKIE_NAMES above.
    if (!options.cookieSession) {
        storeDispatcher.on(
            StoreDispatcherEventName.ACCESS_TOKEN_EXPIRE_DATE_UPDATED,
            (input) => {
                if (input) {
                    cookieSet(CookieName.ACCESS_TOKEN_EXPIRE_DATE, input, {
                        maxAge: maxAgeFn(),
                        ...cookieOptions,
                    });
                } else {
                    cookieUnset(CookieName.ACCESS_TOKEN_EXPIRE_DATE, { path: cookiePath });
                }
            },
        );

        storeDispatcher.on(
            StoreDispatcherEventName.ACCESS_TOKEN_UPDATED,
            (input) => {
                if (input) {
                    const maxAge = maxAgeFn();

                    cookieSet(CookieName.ACCESS_TOKEN, input, {
                        maxAge,
                        ...cookieOptions,
                    });
                } else {
                    cookieUnset(CookieName.ACCESS_TOKEN, { path: cookiePath });
                }
            },
        );

        storeDispatcher.on(
            StoreDispatcherEventName.REFRESH_TOKEN_UPDATED,
            (input) => {
                if (input) {
                    cookieSet(CookieName.REFRESH_TOKEN, input, cookieOptions);
                } else {
                    cookieUnset(CookieName.REFRESH_TOKEN, { path: cookiePath });
                }
            },
        );

        storeDispatcher.on(
            StoreDispatcherEventName.ID_TOKEN_UPDATED,
            (input) => {
                if (input) {
                    cookieSet(CookieName.ID_TOKEN, input, cookieOptions);
                } else {
                    cookieUnset(CookieName.ID_TOKEN, { path: cookiePath });
                }
            },
        );
    }

    storeDispatcher.on(
        StoreDispatcherEventName.REALM_MANAGEMENT_UPDATED,
        (input) => {
            if (input) {
                cookieSet(CookieName.REALM_MANAGEMENT, input, cookieOptions);
            } else {
                cookieUnset(CookieName.REALM_MANAGEMENT, { path: cookiePath });
            }
        },
    );

    dropShadowingCookies();

    readCookies();

    if (typeof window !== 'undefined' && options.userStorage && !options.cookieSession) {
        const userStorageKey = buildUserStorageKey(cookiePrefix);

        storeDispatcher.on(
            StoreDispatcherEventName.USER_UPDATED,
            (input) => writeStoredUser(userStorageKey, input),
        );

        if (!store.accessToken && !store.refreshToken) {
            writeStoredUser(userStorageKey, null);
        } else if (!store.user) {
            const stored = readStoredUser(userStorageKey);

            if (stored) {
                store.seedUser(stored);
            }
        }
    }

    // Another tab may have signed out while this one was in the background:
    // the store compares what it holds against the cookies when it resolves.
    // Cookie mode holds nothing to compare.
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && !options.cookieSession) {
        const check = () => {
            if (document.visibilityState === 'visible') {
                store.resolve().catch(() => { /* reported to whoever resolves next */ });
            }
        };

        document.addEventListener('visibilitychange', check);
        window.addEventListener('focus', check);

        app.onUnmount(() => {
            document.removeEventListener('visibilitychange', check);
            window.removeEventListener('focus', check);
        });
    }

    provideStoreFactory(storeFactory, app);
}
