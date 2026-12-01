/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { HTTPClientInput } from './core/http-client/types.ts';
import type { Pinia } from 'pinia';
import type { HydrationStore } from './core/hydration/index.ts';
import type { StorePreferences } from './core/store/index.ts';

export type CookieOptions = {
    path?: string;
    expires?: Date;
    maxAge?: number;
    domain?: string;
    secure?: boolean;
    httpOnly?: boolean;
    sameSite?: boolean | 'none' | 'lax' | 'strict';
    partitioned?: boolean;
};
export type CookieSetFn = (
    key: string,
    value: any,
    options: CookieOptions,
) => void;

/**
 * Remove a cookie on `options.path`, which is not always the store's
 * `cookiePath` (see `cookieShadowCleanup`).
 */
export type CookieUnsetFn = (
    key: string,
    options: CookieOptions,
) => void;

export type CookieGetFn = (
    key: string,
) => any;

export type Options = {
    baseURL: string,
    /**
     * The client the kit uses instead of `new Client({ baseURL })`: one
     * instance for every consumer, or a function the kit calls once per
     * consumer (the store, the provided client, the authentication hook's
     * refresh and revoke). Prefer the function, returning a NEW client per
     * call: with one instance the hook's refresh runs on the client the hook
     * is attached to, where a 401 from `/token` waits on its own refresh. A
     * server render uses it to keep the base url public while dialing an
     * internal address (`createRebasedTransport`).
     */
    httpClient?: HTTPClientInput,

    realtime?: boolean,
    realtimeURL?: string,

    translatorLocale?: string,

    cookieSet?: CookieSetFn,
    cookieUnset?: CookieUnsetFn,
    cookieGet?: CookieGetFn,
    /**
     * Path the store cookies are written with: the app's own mount point.
     * See the store install option of the same name.
     */
    cookiePath?: string,
    /**
     * Clear store cookies left on other paths at install. See the store
     * install option of the same name.
     */
    cookieShadowCleanup?: boolean,
    /**
     * Mark the store cookies `Secure`. See the store install option of the
     * same name.
     */
    cookieSecure?: boolean,
    /**
     * Authenticate on the opaque, `HttpOnly` session cookie the server issues
     * instead of on a token pair held in JavaScript (plan 088). Opt-in, and
     * only usable by a surface served from the API's own origin — see the
     * store install option of the same name.
     */
    cookieSession?: boolean,

    /**
     * The account-level UI preferences, as the refs the app owns: the store
     * seeds them from the session and writes a change back. See the store
     * install option of the same name.
     */
    preferences?: StorePreferences,

    pinia?: Pinia,
    isServer?: boolean,

    /**
     * Bucket for the SSR to client handoff, backed by the host's hydration
     * payload. Without it components never load during the server render,
     * because the result could not be transported to the browser.
     */
    hydrationStore?: HydrationStore
};
