/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export type RuntimeOptions = {
    /**
     * Explicit URL of the Authup API (client-side)
     */
    apiURL?: string,

    /**
     * Explicit URL of the Authup API (server-side)
     *
     * Kept in the private `runtimeConfig.authup`, never in the public block
     * that is serialized into every rendered page. The runtime override is
     * `NUXT_AUTHUP_SERVER_API_URL`, not `NUXT_PUBLIC_AUTHUP_SERVER_API_URL`.
     */
    serverApiURL?: string,

    /**
     * Runtime config key to retrieve the Authup API URL
     * (client-side & server-side)
     */
    apiURLRuntimeKey?: string,

    /**
     * Explicit cookie domain
     * (client-side & server-side)
     */
    cookieDomain?: string,

    /**
     * Runtime config key to retrieve the cookie domain
     * (client-side & server-side)
     */
    cookieDomainRuntimeKey?: string,

    /**
     * Prefix prepended to every session cookie name
     * (client-side & server-side)
     *
     * The session cookies are written under fixed names (`access_token`,
     * `refresh_token`, ...). Widening `cookieDomain` delivers those names to
     * every host under that domain, so any other authup client there writes
     * the same names and the browser ends up holding two records under one.
     * A prefix keeps them apart.
     *
     * Prepended verbatim, so `flame_` writes `flame_access_token`. Use cookie
     * name characters only: letters, digits, `_`, `-`, `.`, never `:` or a
     * space.
     */
    cookiePrefix?: string,

    /**
     * How long a request to the Authup API waits for an answer, in
     * milliseconds
     * (client-side & server-side)
     *
     * Default: 30000. `0` disables the timeout.
     */
    timeout?: number,

    /**
     * What happens to a request the API refused as unauthenticated
     * (client-side; a server render never refreshes)
     *
     * `all` refreshes the token and sends the request again, `safe`
     * refreshes but sends only a GET, HEAD or OPTIONS request again, so a
     * write is never sent twice, `none` does neither.
     *
     * Default: all
     */
    retry?: 'all' | 'safe' | 'none',

    /**
     * Whether a server renders the application, which decides where the
     * session is kept: cookies for what a render reads, the local storage
     * for everything without one.
     *
     * Default: what the response shows (rendered on the server, hydrated,
     * or a token cookie is present). Set it for an application that renders
     * only some pages on the server.
     */
    ssr?: boolean,

    /**
     * Path of the home route
     * Default: /
     */
    homeRoute?: string,

    /**
     * Path of the login route
     * Default: /login
     */
    loginRoute?: string
};

export type StorageSSRContext = {
    /**
     * The `ssr` option, when it is set.
     */
    configured?: boolean,
    /**
     * Whether this code runs in the server render.
     */
    server: boolean,
    serverRendered: boolean,
    hydrating: boolean,
    /**
     * Reads a cookie by its unprefixed name.
     */
    readCookie: (name: string) => string | null | undefined
};

/**
 * The options in the public `runtimeConfig.public.authup`.
 */
export type PublicRuntimeOptions = Omit<RuntimeOptions, 'serverApiURL'>;

/**
 * The options in the private `runtimeConfig.authup`.
 */
export type ServerRuntimeOptions = Pick<RuntimeOptions, 'serverApiURL'>;

/**
 * One entry of the `requirePermissions` route meta. A bare name is the
 * global definition; the object form names a definition owned by a realm
 * and/or a client.
 */
export type RoutePermissionRequirement = string | {
    name: string,
    realmId?: string | null,
    clientId?: string | null,
};

export type MiddlewareHookPayload = {
    to: {
        fullPath: string
    },
    from: {
        fullPath: string
    },
};
