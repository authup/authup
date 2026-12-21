/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { CookieName } from '@authup/core-http-kit';
import type {
    StoreStorageName,
    StoreStorageNameResolver,
    StoreStorageNameResolverContext,
} from '../types.ts';
import { STORE_STORAGE_USER_NAME } from './constants.ts';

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

/**
 * Whether a server render reads the value: with `ssr` everything but the
 * id token and the last known user, which no render needs.
 */
export function isStoreStorageNameRendered(name: StoreStorageName, ssr: boolean) : boolean {
    return ssr &&
        name !== CookieName.ID_TOKEN &&
        name !== STORE_STORAGE_USER_NAME;
}

/**
 * The rule of where each value is kept. A server render reads cookies only,
 * so with `ssr` what it reads is a cookie and the rest is in the local
 * storage. Without `ssr` everything is there and no cookie is touched. A
 * browser without a usable local storage keeps the values in cookies either
 * way, the user excepted.
 */
export function createStoreStorageNameResolver(context: StoreStorageNameResolverContext) : StoreStorageNameResolver {
    const isServer = typeof window === 'undefined';

    return (name) => {
        if (
            context.cookieSession &&
            (name === STORE_STORAGE_USER_NAME || TOKEN_NAMES.includes(name))
        ) {
            return 'none';
        }

        if (isStoreStorageNameRendered(name, context.ssr)) {
            return 'cookie';
        }

        if (context.local) {
            return 'local';
        }

        return isServer || name === STORE_STORAGE_USER_NAME ? 'none' : 'cookie';
    };
}
