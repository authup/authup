/*
 * Copyright (c) 2023.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    Store as BaseStore,
    StoreDefinition as BaseStoreDefinition,
    Pinia,
    _ExtractActionsFromSetupStore,
    _ExtractGettersFromSetupStore,
    _ExtractStateFromSetupStore,
} from 'pinia';
import type { Realm, User } from '@authup/core-kit';
import type { OAuth2TokenGrantResponse } from '@authup/specs';
import type { CookieName, IClient } from '@authup/core-http-kit';
import type { HTTPClientInput } from '../http-client/types.ts';
import type { Ref } from 'vue';
import type {
    CookieGetFn,
    CookieOptions,
    CookieSetFn,
    CookieUnsetFn,
} from '../../types.ts';
import type { createStore } from './create.ts';
import type { StoreDispatcher } from './dispatcher/index.ts';

export type RealmMinimal = Pick<Realm, 'id' | 'name'> & Partial<Pick<Realm, 'displayName'>>;
export type UserMinimal = Pick<User, 'id' | 'name' | 'displayName' | 'email'>;

/**
 * The two UI preferences an account holds, as the refs the app already owns:
 * the `vc-locale` source `@vuecs/locale` reads (a BCP47 tag or `auto`) and
 * the `vc-color-mode` source (`light`, `dark` or `system`). The store seeds
 * them from the `locale` / `color_mode` introspection claims on every
 * session commit, writes an explicit browser value up once when the account
 * holds none, and writes a change back to the user's `locale` / `colorMode`
 * attribute. Either may be left out; with neither, nothing of that runs.
 */
export type StorePreferences = {
    locale?: Ref<string>,
    colorMode?: Ref<string>
};

/**
 * A user record handed to the store (`setUser`): the preferences it carries,
 * when it carries them, are what the account holds.
 */
export type StorePreferenceRecord = Pick<User, 'id'> & Partial<Pick<User, 'locale' | 'colorMode'>>;

export type StoreSetUserOptions = {
    /**
     * The input is the record a user save answered. It carries every
     * preference the account holds, so one it lacks was cleared.
     */
    saved?: boolean
};

export type StorePreferenceSyncContext = {
    client: IClient,
    preferences: StorePreferences,
    /**
     * The signed-in user's id, or nothing: a change is written for nobody
     * else, and a client subject has no attributes to write to.
     */
    userId: () => string | undefined,
    /**
     * The access token a write is sent with, or nothing in cookie-session
     * mode: the client here is the store's own, which carries no
     * authentication hook.
     */
    accessToken: () => string | undefined
};

type StoreData = ReturnType<typeof createStore>;
export type Store = BaseStore<
    string,
    _ExtractStateFromSetupStore<StoreData>,
    _ExtractGettersFromSetupStore<StoreData>,
    _ExtractActionsFromSetupStore<StoreData>
>;

export type StoreDefinition = BaseStoreDefinition<
    string,
    _ExtractStateFromSetupStore<StoreData>,
    _ExtractGettersFromSetupStore<StoreData>,
    _ExtractActionsFromSetupStore<StoreData>
>;

export type StoreCreateContext = {
    baseURL?: string,
    httpClient?: HTTPClientInput,
    dispatcher: StoreDispatcher,
    /**
     * Authenticate on the server-issued session cookie instead of a token
     * pair (plan 088). See the install option of the same name.
     */
    cookieSession?: boolean,
    preferences?: StorePreferences,
    /**
     * The prefix of the stored values: the refresh lock is named after the
     * refresh token it guards. See the install option of the same name.
     */
    cookiePrefix?: string,
    /**
     * The timeout of the client the store builds. See the install option of
     * the same name.
     */
    timeout?: number,
    /**
     * Reads a stored value (a cookie or a local storage entry) as it is
     * now. A refresh reads the token pair another tab may have rotated
     * meanwhile and adopts it instead of presenting a consumed refresh
     * token (#3925).
     */
    readStored?: (name: StoreStorageName) => unknown
};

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

export type StoreTokenGrantAcquisition = {
    response: OAuth2TokenGrantResponse,
    /**
     * False when a logout or a newer session landed meanwhile: the grant
     * was not written (and was revoked when it was freshly exchanged).
     */
    applied: boolean
};

/**
 * The part of the Web Locks API a refresh holds.
 */
export type RefreshLockManager = {
    request: <T>(
        name: string,
        options: { signal?: AbortSignal },
        callback: () => Promise<T>,
    ) => Promise<T>
};

export type StoreLoginContext = {
    name: string,
    password: string,
    realmId?: string,
    /**
     * A second-factor proof (TOTP or recovery code) submitted alongside the
     * credentials when the user holds a confirmed authenticator — otherwise
     * the password grant rejects the login with `mfa_required`.
     */
    otp?: string
};

export type StoreInstallOptions = {
    baseURL?: string,
    httpClient?: HTTPClientInput,
    cookieSet?: CookieSetFn,
    cookieUnset?: CookieUnsetFn,
    cookieGet?: CookieGetFn,
    /**
     * Prepended verbatim to the name of every store cookie, on every read,
     * write and unset (`flame_` writes `flame_access_token`), to the name of
     * the cross-tab refresh lock and to every local storage key
     * (`flame_authup.id_token`). Two apps whose cookies or local storage
     * reach each other (one origin, or a shared cookie domain) but that
     * keep separate sessions each pass their own.
     *
     * `cookieGet`, `cookieSet` and `cookieUnset` receive the prefixed name.
     * Use cookie name characters only. Defaults to none.
     */
    cookiePrefix?: string,
    /**
     * Path the store cookies are written (and cleared) with, defaulting to
     * the root. It is the app's own mount point, not the API's: the cookies
     * are read back in JavaScript to rehydrate the store and are never sent
     * to the API as credentials, and a cookie can only be written for the
     * writing document's origin regardless.
     *
     * Every authup surface on one origin must pass the SAME value. They share
     * cookie names, so two paths mean two shadowing sets that expire
     * independently and can pair a `user` from one login with a token from
     * another. Note the path is hygiene, not isolation: same-origin code
     * reads any path through an iframe.
     *
     * Normalized to a leading `/` and no trailing `/` (`/ui/` is written as
     * `/ui`), and every write and unset carries the NORMALIZED form, so a
     * host store comparing paths compares against that.
     */
    cookiePath?: string,
    /**
     * Clear the store cookies on the other paths that reach the document
     * before reading them, the copies written before `cookiePath` existed.
     * Defaults to whether the kit writes the cookies itself, i.e. neither
     * `cookieSet` nor `cookieUnset` is given.
     *
     * Each clear is a `cookieUnset` naming a path other than the normalized
     * `cookiePath` (the raw `cookiePath` included, when it had a trailing
     * slash). A host store that keeps no paths must leave this off, or every
     * install deletes the session it is about to read.
     */
    cookieShadowCleanup?: boolean,
    /**
     * Mark the store cookies `Secure`. Defaults to whether the document is
     * served over https, which a server render cannot tell, so a host that
     * writes the cookies during a render (a Nuxt `useCookie` writer) passes
     * the request's own scheme.
     */
    cookieSecure?: boolean,
    /**
     * Authenticate on an opaque, `HttpOnly` session cookie the server issues
     * instead of on a token pair held in JavaScript (plan 088).
     *
     * Opt-in per consumer and only usable by a surface served from the API's
     * own origin: the credential is `SameSite=Strict`, so a cross-origin host
     * never carries it and must stay on the default bearer path. In this mode
     * the store neither reads nor writes the token cookies — the session is
     * resolved from `GET /sessions/@me/introspect` and ended through
     * `DELETE /sessions/@me`.
     */
    cookieSession?: boolean,
    /**
     * The account-level UI preferences, see {@link StorePreferences}.
     */
    preferences?: StorePreferences,
    /**
     * Whether a server renders the app, which decides what is stored where.
     * A server reads cookies only, so by default (`true`) the access token,
     * its expire date, the refresh token and the management realm are
     * cookies; the id token and the last known user, which no render reads,
     * are in `localStorage`. With `false` everything is in `localStorage`
     * and no cookie is read or written.
     *
     * A browser without a usable `localStorage` keeps the values in cookies
     * either way. Nothing is moved between the two: an app switching to
     * `false` starts signed out, and the cookies stay for whoever else on
     * the host reads them.
     */
    ssr?: boolean,
    /**
     * Runs the callback once the server-rendered markup is hydrated. The
     * last known user is shown only then, since the markup holds none.
     * Defaults to the moment the app has mounted; a host whose root
     * suspends (Nuxt) passes its own signal. Not used with `ssr: false`.
     */
    onHydrated?: (callback: () => void) => void,
    /**
     * How long a request of the client the store builds waits for an
     * answer, in milliseconds (default 30 seconds, `0` disables it). A
     * client passed as `httpClient` keeps its own.
     */
    timeout?: number,
    pinia?: Pinia
};

/**
 * Options for {@see Store.logout}.
 */
export type StoreLogoutOptions = {
    /**
     * Whether to END the session server-side, not merely this instance.
     *
     * Defaults to true, which is what a real sign-out means. Pass false where
     * the teardown is a reaction to a failure rather than an intent: in cookie
     * mode the revoke deletes the `auth_sessions` row, so a transient error
     * would otherwise destroy a session that is still perfectly good.
     */
    revoke?: boolean,
    /**
     * Whether to revoke the token pair this instance holds. Defaults to true:
     * a teardown drops the tokens from the browser, and a pair dropped but not
     * revoked leaves a live refresh token nothing holds. Pass false only where
     * this instance never owned the pair, a server render reading the
     * browser's cookies, which must not end the session it merely looked at.
     */
    revokeTokens?: boolean
};
