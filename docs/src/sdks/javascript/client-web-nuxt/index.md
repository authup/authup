# Client-Web-Nuxt

This package provides a module for nuxt, which is build on top of the [client-web-kit](./../client-web-kit/index.md) package.

## Installation

Add the package as a dev-dependency to the project.

```sh
npm install @authup/client-web-nuxt --save-dev
```

## Configuration

Modify the `nuxt.config.ts` file and extend the modules section.
The module can be configured with different [options](#options).
In the following code snippet, the URL for the Authup API is provided via runtimeConfig.
The one server-only option, `serverApiURL`, is written to the private `runtimeConfig.authup` rather than the public block, so the internal API address is never serialized into the rendered page; override it at runtime with `NUXT_AUTHUP_SERVER_API_URL` (not `NUXT_PUBLIC_AUTHUP_SERVER_API_URL`). It only changes where the server render sends its requests: every URL the kit's client derives from the API URL (identity provider links, the OAuth2 endpoints) keeps the public one. A `buildAuthorizeURL` call takes its base from you, so pass it the public `apiURL`.

The module validates its options when Nuxt builds the app: `apiURL` and `serverApiURL` must be empty or an `http(s)` URL, and `cookiePrefix` may only contain letters, digits, `_`, `-` and `.`. On Nuxt >= 4.7 it also registers a schema for each option, so an environment override applies even to an option the config does not set, and it always keeps the option's type: a string, except `timeout` (a number). Nuxt checks only that type at startup, not the URL or prefix format.

```typescript
import { defineNuxtConfig } from 'nuxt';

export default defineNuxtConfig({
    // ...
    runtimeConfig: {
        authupUrl: process.env.AUTHUP_URL,
        public: {
            authupUrl: process.env.AUTHUP_URL
        }
    },
    modules: [
        [
            '@authup/client-web-nuxt',
            {
                apiURLRuntimeKey: 'authupUrl',
                // module options
            }
        ]
    ]
    // ...
});
```

## Options

The following module options are available:

```typescript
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
     * See "Namespacing the session cookies" below.
     */
    cookiePrefix?: string,

    /**
     * How long a request to the Authup API waits for an answer,
     * in milliseconds (client-side & server-side)
     * Default: 30000, 0 disables the timeout
     */
    timeout?: number,

    /**
     * What happens to a request the API refused as unauthenticated
     * (client-side): `all` refreshes the token and sends the request
     * again, `safe` sends only a GET, HEAD or OPTIONS request again,
     * `none` neither refreshes nor retries
     * Default: all
     */
    retry?: 'all' | 'safe' | 'none',

    /**
     * Whether a server renders the application, which decides where the
     * session is kept (see below).
     * Default: read off the response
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
```

## Where the session is stored

The `ssr` option (`NUXT_PUBLIC_AUTHUP_SSR`) decides it. Without it the module reads it off the response:
a render on the server, a page the browser hydrates, or a token cookie that is present all count as
server-rendered. Set the option for an application that renders only some of its pages on the server, so
every page keeps the session in the same place.

| Value | `ssr: true` | `ssr: false` |
|---|---|---|
| access token, its expire date, refresh token | cookie | `localStorage` |
| management realm (`realm_management`) | cookie | `localStorage` |
| id token | `localStorage` | `localStorage` |
| last known user (`id`, `name`, `displayName`, `email`) | `localStorage` | `localStorage` |

With server rendering the render reads the token cookies; the id token and the last known user are
only ever needed in the browser. With `ssr: false` the module reads and writes no session cookie, unless the browser has no usable
`localStorage`: the values then fall back to cookies.
Details are in the kit's [Session](../client-web-kit/session.md#where-the-session-is-stored) guide.

## Namespacing the session cookies

The session cookies are written under fixed names (`access_token`,
`refresh_token`, `realm_management`, ...). Widening `cookieDomain` delivers
those names to every host under that domain, so any other authup client
reachable there writes the same names and the browser ends up holding two
records under one name. A read takes the first, which can be the older one,
and each side then drives on, refreshes and revokes the other's tokens. It
surfaces as being signed out on the next page load.

Set `cookiePrefix` to keep them apart:

```typescript
export default defineNuxtConfig({
    // ...
    modules: [
        [
            '@authup/client-web-nuxt',
            {
                apiURLRuntimeKey: 'authupUrl',
                cookieDomainRuntimeKey: 'cookieDomain',
                cookiePrefix: 'flame_'
            }
        ]
    ]
    // ...
});
```

The value is prepended verbatim, so `access_token` becomes
`flame_access_token`. Use cookie name characters only: letters, digits, `_`,
`-` and `.`, never `:` or a space.

Two consequences to plan for:

- **The prefix applies to everything that reads these cookies**, not only the
  Nuxt app. A resource server of your own that reads the access token out of
  the cookie, because a file download is a top-level navigation and cannot
  carry an `Authorization` header, must read the prefixed name.
- **Cookies written before the prefix was set are afterwards neither read nor
  cleared**, because signing out only clears the prefixed names. So sign out
  *before* you set the prefix, and nothing is left behind. If you have already
  switched, the leftovers still clear themselves: `refresh_token`, `id_token`,
  `realm` and `realm_management` are session cookies that go away when the
  browser closes, and the bare `access_token` pair carries the access token's
  own lifetime, 15 minutes by default. Clear them for the domain by hand if
  you would rather not wait.

## Server rendering and token refresh

The server never refreshes a token. A refresh rotates the refresh token, and
two server renders of one browser session (two restored tabs, a prefetch next
to a navigation) would both present the same one. With strict replay
detection, the second use revokes the session and the user is signed out.

Instead, a request whose access token is missing or about to expire, while a
refresh token is still there, is rendered client-only. The browser refreshes
first, then the route middleware runs its checks, so the user stays signed in
and is never sent to the login route because of it. This happens once after
the access token expired, for example when a user comes back to the app after
a while. Every other request renders on the server as before.

The client-only render is decided by a server middleware. Nuxt's experimental Vite
server builder (`server.builder: 'vite'`) runs no server middleware, so there
such a request still renders on the server: the session stays restoring, the
route middleware applies no check during that render, and the browser
refreshes and runs the checks after hydration.

In the browser, every refresh holds a [Web Lock](https://developer.mozilla.org/docs/Web/API/Web_Locks_API)
shared by all tabs of the origin. A tab that waited for another tab's refresh
picks up the rotated tokens from the cookies instead of presenting its own
refresh token again.

Three cases stay outside the lock: a browser without the Web Locks API, apps
on different subdomains that share the session cookies through
`cookieDomain`, since a lock is held per origin, and a tab that waited 10
seconds for the lock (a stalled token request in another tab), which then
refreshes without it and may present the same refresh token as the holder.
For those, give the server a short
[`tokenRefreshGracePeriod`](../../../guide/deployment/configuration-server-core.md),
for example `10` seconds, so a refresh token reused right after its rotation
is accepted instead of being treated as a replay.
