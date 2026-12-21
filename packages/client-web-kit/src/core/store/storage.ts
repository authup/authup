/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import { isObject } from '@authup/kit';
import type {
    StoreStorage,
    StoreStorageContext,
    StoreStorageMedium,
    StoreStorageName,
    StoreStorageSetOptions,
    UserMinimal,
} from './types.ts';

export const STORE_STORAGE_USER_NAME = 'user';

/**
 * The names holding a token pair. Cookie mode (plan 088) neither reads
 * nor writes them, wherever they would be stored.
 *
 * NOT reading them is the whole of finding 1: the hosted auth pages write
 * these names at the same path on the same origin, so seeding them gave
 * the console a bearer, and header-wins precedence meant the session
 * cookie was never consulted: the cookie path would have been unreachable
 * on its own happy path. The authentication hook stays installed (it is
 * inert without an access token, and `installHTTPClient` throws when it
 * was never provided).
 *
 * NOT writing them matters just as much: those entries are the hosted auth
 * console's lingering SSO session, which `prompt=none` and
 * `prompt=select_account` depend on for every other RP on the origin. A
 * console `logout()` clears every token ref, so with the listeners
 * writing through it would clear them as a side effect. The console does
 * not write them.
 *
 * Scoped precisely, because the wider claim would be wrong: this is about
 * the STORED TOKENS, not the session behind them. A deliberate sign-out does end
 * the session row, and since the authorize flow reuses the bearer session
 * (#3191 session continuity) that row IS the hosted page's session, so
 * signing out of the account console signs the browser out of the IdP.
 * That is the intended semantic on the IdP's own origin. What it leaves
 * behind is stale stored tokens naming a deleted row: they fail at the API
 * (the middleware checks the session), so the state self-heals, and
 * `/token/introspect` reporting them `active` in the meantime is its
 * documented jti+exp contract rather than a session check.
 */
const TOKEN_NAMES : StoreStorageName[] = [
    CookieName.ACCESS_TOKEN,
    CookieName.ACCESS_TOKEN_EXPIRE_DATE,
    CookieName.REFRESH_TOKEN,
    CookieName.ID_TOKEN,
];

// Stored as JSON; every other value is a plain string.
const JSON_NAMES : StoreStorageName[] = [
    CookieName.REALM_MANAGEMENT,
    STORE_STORAGE_USER_NAME,
];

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

/**
 * The stored user, or nothing for anything else than one.
 */
export function toStoredUser(input: unknown) : UserMinimal | undefined {
    if (
        !isObject(input) ||
        typeof input.id !== 'string' ||
        typeof input.name !== 'string'
    ) {
        return undefined;
    }

    return {
        id: input.id,
        name: input.name,
        displayName: typeof input.displayName === 'string' ? input.displayName : null,
        email: typeof input.email === 'string' ? input.email : '',
    };
}

function serialize(value: unknown) : string {
    if (typeof value === 'string') {
        return value;
    }

    if (value instanceof Date) {
        return value.toISOString();
    }

    return JSON.stringify(value);
}

/**
 * Where the store keeps what survives a page load. A server render reads
 * cookies only, so with `ssr` the tokens and the management realm are
 * cookies and nothing but the id token and the last known user, which no
 * render needs, is in the local storage. Without `ssr` everything is there
 * and no cookie is touched. A browser without a usable local storage keeps
 * the values in cookies either way, the user excepted.
 */
export function createStoreStorage(context: StoreStorageContext) : StoreStorage {
    const local = getLocalStorage();
    const isServer = typeof window === 'undefined';

    const isRendered = (name: StoreStorageName) : boolean => context.ssr &&
        name !== CookieName.ID_TOKEN &&
        name !== STORE_STORAGE_USER_NAME;

    const medium = (name: StoreStorageName) : StoreStorageMedium => {
        if (
            context.cookieSession &&
            (name === STORE_STORAGE_USER_NAME || TOKEN_NAMES.includes(name))
        ) {
            return 'none';
        }

        if (isRendered(name)) {
            return 'cookie';
        }

        if (local) {
            return 'local';
        }

        return isServer || name === STORE_STORAGE_USER_NAME ? 'none' : 'cookie';
    };

    const key = (name: StoreStorageName) => buildStoreStorageKey(name, context.cookiePrefix, context.cookiePath);

    const readLocal = (name: StoreStorageName) : string | undefined => {
        try {
            return local?.getItem(key(name)) || undefined;
        } catch {
            return undefined;
        }
    };

    const removeLocal = (name: StoreStorageName) => {
        try {
            local?.removeItem(key(name));
        } catch {
            // nothing removed
        }
    };

    // A cookie expires the access token through its max age. The local
    // storage keeps an entry for good, so the stored expire date decides.
    const isLocalAccessTokenExpired = () : boolean => {
        const raw = readLocal(CookieName.ACCESS_TOKEN_EXPIRE_DATE);

        if (!raw) {
            return false;
        }

        const time = new Date(raw).getTime();

        return Number.isNaN(time) || time <= Date.now();
    };

    const get = (name: StoreStorageName) : unknown => {
        const target = medium(name);

        if (target === 'none') {
            return undefined;
        }

        if (target === 'cookie') {
            return context.cookieGet(name);
        }

        if (
            (name === CookieName.ACCESS_TOKEN || name === CookieName.ACCESS_TOKEN_EXPIRE_DATE) &&
            isLocalAccessTokenExpired()
        ) {
            removeLocal(CookieName.ACCESS_TOKEN);
            removeLocal(CookieName.ACCESS_TOKEN_EXPIRE_DATE);

            return undefined;
        }

        const raw = readLocal(name);

        if (!raw || !JSON_NAMES.includes(name)) {
            return raw;
        }

        try {
            const data : unknown = JSON.parse(raw);

            return isObject(data) ? data : undefined;
        } catch {
            return undefined;
        }
    };

    const set = (name: StoreStorageName, value: unknown, options?: StoreStorageSetOptions) => {
        const target = medium(name);

        if (target === 'cookie') {
            context.cookieSet(name, value, options ?
                { maxAge: options.maxAge, ...context.cookieOptions } :
                context.cookieOptions);

            return;
        }

        if (target === 'local') {
            try {
                local?.setItem(key(name), serialize(value));
            } catch {
                // nothing stored (quota)
            }
        }
    };

    const unset = (name: StoreStorageName) => {
        const target = medium(name);

        if (target === 'cookie') {
            context.cookieUnset(name, { path: context.cookiePath });
        } else if (target === 'local') {
            removeLocal(name);
        }
    };

    // The one upgrade step: versions before the id token moved wrote it as a
    // cookie. Token cookies are never moved for `ssr: false`, since an app
    // sharing its host with authup's own pages would take their session.
    const adoptLegacyIdToken = () => {
        if (!context.ssr || medium(CookieName.ID_TOKEN) !== 'local') {
            return;
        }

        const legacy : unknown = context.cookieGet(CookieName.ID_TOKEN);

        if (!legacy) {
            return;
        }

        if (typeof legacy === 'string' && !readLocal(CookieName.ID_TOKEN)) {
            set(CookieName.ID_TOKEN, legacy);
        }

        context.cookieUnset(CookieName.ID_TOKEN, { path: context.cookiePath });
    };

    return {
        medium,
        isRendered,
        key,
        get,
        set,
        unset,
        adoptLegacyIdToken,
    };
}
