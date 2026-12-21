<p align="center">
    <img src="https://raw.githubusercontent.com/authup/authup/master/.github/assets/logo.svg" alt="Authup logo" width="96" height="96" />
</p>

<h1 align="center">@authup/client-web-kit</h1>

<p align="center">
    <b>A Pinia session store, an HTTP client and permission checks for Vue 3 apps that sign in with Authup.</b><br>
    Token refresh, the authorize flow and server-side rendering, written once for every Authup client. The components live in <a href="https://github.com/authup/authup/tree/master/packages/client-web-components">@authup/client-web-components</a>.
</p>

<p align="center">
    <a href="https://www.npmjs.com/package/@authup/client-web-kit"><img src="https://img.shields.io/npm/v/@authup/client-web-kit" alt="npm version" /></a>
    <a href="https://github.com/authup/authup/actions/workflows/main.yml"><img src="https://github.com/authup/authup/actions/workflows/main.yml/badge.svg" alt="CI" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="License: Apache-2.0" /></a>
</p>

<p align="center">
    <a href="#installation"><b>Installation</b></a> · <a href="#usage">Usage</a> · <a href="#api">API</a> · <a href="https://authup.org">Documentation</a>
</p>

---

## Why @authup/client-web-kit?

A Vue app that signs in at Authup needs the same client half every time: a session that survives a reload, a token that renews itself and a guard that knows what the signed-in user may do. Authup's own admin, account and auth consoles are built on this package, and so can your app be. It renders nothing: the forms, lists and workflow screens are [`@authup/client-web-components`](https://github.com/authup/authup/tree/master/packages/client-web-components), built on top of it.

| Concern | Without it | With it |
|---|---|---|
| **Session** | Store tokens yourself, decide when they are stale, refresh them before they expire | A Pinia store with `login()`, `resolve()`, `logout()` and a `status` ref; the HTTP client renews the access token on a 401 and retries |
| **Sign-in** | Build the PKCE pair, the `/authorize` URL and the code exchange | `createPKCE()`, `buildAuthorizeURL()`, `saveAuthorizationRequest()` and `store.exchangeAuthorizationCode()` |
| **Permissions** | Hand-written role checks in templates | `usePermissionCheck({ name })`, a fail-closed `Ref<boolean>` answered by the server's verdicts for the signed-in user |
| **Server rendering** | Lists fetched on the server, then fetched again on hydration | An optional `hydrationStore` hands server-rendered rows and verdicts to the browser |

## Installation

```shell
npm install @authup/client-web-kit
```

The package is ESM-only and needs Node.js `>=26.0.0` for builds and server rendering.

The consumer installs the singletons the kit shares with the app (a second copy would split them):

```shell
npm install vue pinia ilingo @ilingo/vue @ilingo/validup-vue validup @validup/vue socket.io-client \
    @vuecs/design @vuecs/locale
```

For the components, add [`@authup/client-web-components`](https://github.com/authup/authup/tree/master/packages/client-web-components) and its peers; their styles live in [`@authup/client-web-components-theme`](https://github.com/authup/authup/tree/master/packages/client-web-components-theme), and Authup's full look in [`@authup/client-web-theme`](https://github.com/authup/authup/tree/master/packages/client-web-theme). For Nuxt, use [`@authup/client-web-nuxt`](https://github.com/authup/authup/tree/master/packages/client-web-nuxt), which installs the kit for you.

## Usage

### Install the plugin

```typescript
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import vuecs from '@vuecs/core';
import installForms from '@vuecs/forms';
import installPagination from '@vuecs/pagination';
import clientWebComponentsTheme from '@authup/client-web-components-theme';
import clientWebTheme from '@authup/client-web-theme';
import { install } from '@authup/client-web-kit';
import { buildVuecsInstallOptions, install as installComponents } from '@authup/client-web-components';
import App from './App.vue';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);

install(app, {
    baseURL: 'https://auth.example.com',
    pinia,
});
installComponents(app);

const vuecsOptions = app.runWithContext(() => buildVuecsInstallOptions({
    themes: [clientWebComponentsTheme(), clientWebTheme()],
}));

app.use(vuecs, vuecsOptions);
app.use(installForms);
app.use(installPagination);

app.mount('#app');
```

- **Install the kit before vuecs.** `install()` provides the translator, and `buildVuecsInstallOptions()` reads it to translate the submit-button labels, so it has to run inside `app.runWithContext()` after the kit.
- **Install `@vuecs/forms` and `@vuecs/pagination` yourself, after `app.use(vuecs, ...)`.** The kit deliberately does not install them, so they pick up your themes.
- `install()` provides the store, the HTTP client (with the token-renewal hook), the translator and the `@validup/vue` defaults (a blank optional field is submitted as `null`). The components' `install()` registers the entity components globally only when you pass `components: true` or a list of names.

### Read and drive the session

```typescript
import { StoreAuthStatus, injectStore } from '@authup/client-web-kit';

const store = injectStore(pinia);

await store.login({ name: 'admin', password: 'start123', realmId: 'master' });

if (store.status === StoreAuthStatus.AUTHENTICATED) {
    console.log(store.user?.name, store.realmName);
}

await store.resolve();
await store.logout();
```

- `status` is derived from what the store holds: `unauthenticated` (nothing), `authenticating` (a login or code exchange in flight), `restoring` (an artifact without a complete session, for example a refresh token alone) and `authenticated` (token, realm and user present).
- **`restoring` is not a spinner state.** Nothing restores a session until some caller runs `resolve()`, which either completes it (refreshing if needed) or clears it. Await `resolve()` in your router guard.
- `lastAuthOrigin` says how the current session started in this app instance: `login`, `exchange` or `restore`.
- `store.user` is built from the token introspection and holds `id`, `name`, `displayName` and `email`. Load the full record yourself when you need more.
- `logout()` revokes the token pair, and in cookie mode also ends the server-side session. Pass `{ revoke: false }` when the teardown reacts to a failure rather than to a sign-out, so a transient error does not destroy a session that is still good.

### Gate UI on a permission

```typescript
import { PermissionName } from '@authup/core-kit';
import { usePermissionCheck } from '@authup/client-web-kit';
import { defineComponent, h } from 'vue';

export default defineComponent({
    setup() {
        const canUpdate = usePermissionCheck({ name: PermissionName.USER_UPDATE });

        return () => h('button', { disabled: !canUpdate.value }, 'Edit');
    },
});
```

The ref reads `false` until the evaluation settles and re-evaluates when the session or its verdicts change. Call it once in `setup()`, and pass a getter instead of an object to make the context reactive. `usePermissionCheckState()` adds a `settled` ref for callers that must tell "denied" from "not decided yet". The verdicts come from `POST /authorization/check`; the check is advisory, since the server enforces every decision again.

### Sign in with the authorization code flow

```typescript
import {
    buildAuthorizeURL,
    clearAuthorizationRequest,
    createPKCE,
    createState,
    injectStore,
    loadAuthorizationRequest,
    saveAuthorizationRequest,
} from '@authup/client-web-kit';

export async function startLogin() {
    const pkce = await createPKCE();
    const state = createState();
    const redirectUri = `${window.location.origin}/login/callback`;

    saveAuthorizationRequest({
        state,
        code_verifier: pkce.code_verifier,
        redirect_uri: redirectUri,
        client_id: 'my-app',
        realm_id: 'master',
    });

    window.location.href = buildAuthorizeURL({
        baseURL: 'https://auth.example.com',
        clientId: 'my-app',
        realmId: 'master',
        redirectUri,
        state,
        codeChallenge: pkce.code_challenge,
        codeChallengeMethod: pkce.code_challenge_method,
    });
}

export async function handleCallback(code: string, state: string) {
    const request = loadAuthorizationRequest();
    clearAuthorizationRequest();

    if (!request || request.state !== state) {
        throw new Error('Unexpected authorization response.');
    }

    await injectStore(pinia).exchangeAuthorizationCode(code, {
        code_verifier: request.code_verifier,
        redirect_uri: request.redirect_uri,
        client_id: request.client_id,
        realm_id: request.realm_id,
    });
}
```

- `buildAuthorizeURL()` defaults `scope` to `global openid` and sends no `prompt`. Pass `prompt: 'select_account'` so a lingering session offers "continue as / use another account".
- An app that keeps its own session can import these helpers alone. The package is free of side effects and ships one file per module, so a bundler leaves the store, Vue, Pinia, vuecs, ilingo and validup out.
- It also sends `ui_locales` and `ui_color_mode` from the `vc-locale` and `vc-color-mode` cookies, so the hosted pages open in the language and color mode your app uses. Pass `''` to opt out.
- **Replay `redirect_uri` from the saved request.** The token endpoint compares it byte for byte, and by the time the browser is back `window.location` carries `code` and `state`. To return to a page after login, put it into the callback's own query (`/login/callback?redirect=%2Fusers`).
- `buildEndSessionURL()` builds the RP-initiated logout URL; `store.idToken` is the `id_token_hint` it takes.

### Render a workflow form

```typescript
import { ALoginForm } from '@authup/client-web-components';
import { defineComponent, h } from 'vue';

export default defineComponent({
    setup() {
        return () => h(ALoginForm, {
            onDone: () => { window.location.assign('/'); },
        });
    },
});
```

`ALoginForm` renders a realm picker, the password form, the second-factor step when the account has an authenticator, and the realm's identity providers when it is given a `codeRequest`. It emits `done` once the store holds the session and `failed` with the error. The other workflow components are `AAuthorize`, `AMfaChallengeForm`, `ARegisterForm`, `AActivateForm`, `APasswordForgotForm`, `APasswordResetForm`, `ADeviceVerifyForm` and `AEndSessionForm`.

### Sync the account's language and color mode

```typescript
import {
    COLOR_MODE_COOKIE,
    COLOR_MODE_UNSET,
    LOCALE_COOKIE,
    LOCALE_UNSET,
    createCookieRef,
    install,
} from '@authup/client-web-kit';

install(app, {
    baseURL: 'https://auth.example.com',
    pinia,
    preferences: {
        locale: createCookieRef(LOCALE_COOKIE, undefined, LOCALE_UNSET),
        colorMode: createCookieRef(COLOR_MODE_COOKIE, undefined, COLOR_MODE_UNSET),
    },
});
```

Pass the refs your app already reads its locale and color mode from. On every session commit the store seeds them from the account's `locale` and `color_mode` claims; when the account holds nothing it writes an explicit browser value up once; a change to a ref is written back to the user's attribute after a short debounce. `createCookieRef()` returns one ref per cookie name, so every component reading the same cookie sees the same value.

### Hand server-rendered data to the browser

```typescript
install(app, {
    baseURL: 'https://auth.example.com',
    pinia,
    isServer: true,
    hydrationStore: {
        get: <T>(key: string) => payload[key] as T | undefined,
        set: (key, value) => { payload[key] = value; },
        delete: (key) => { delete payload[key]; },
    },
});
```

`payload` is your framework's per-request hydration payload. With a store, collection components load inside `onServerPrefetch` and record their rows, and permission verdicts are recorded too; the hydrating client adopts them instead of fetching again. **Without a store the kit performs no server-side loads at all.** Back it with a fresh object per request: the keys carry no user, so a store shared between requests would serve one user's rows to another.

## Options

The second argument of `install(app, options)`:

| Option | Type | Default | Description |
|---|---|---|---|
| `baseURL` | `string` | (required) | URL of the Authup API. |
| `httpClient` | `IClient \| (() => IClient)` | `new Client({ baseURL })` | The client for each kit consumer: the store, the provided client and the renewal hook's refresh and revoke. A function is called once per consumer; an instance is shared by all of them. The renewal hook never refreshes on the client it is attached to: it calls a function again, and for an instance it builds a second client with the same configuration (`toOptions()`: defaults, headers and transport, no hooks). A server render uses a function to keep the base url public while dialing an internal address (`createRebasedTransport`). |
| `timeout` | `number` | `30000` | How long a request of the kit's own client waits for an answer, in milliseconds (`HTTP_CLIENT_TIMEOUT_DEFAULT`). `0` disables it. A client passed as `httpClient` keeps its own timeout. A timed-out refresh keeps the session, like any outage. |
| `retry` | `boolean \| 'all' \| 'safe'` | `true` | What happens to a request the API refused as unauthenticated. `true` or `'all'`: refresh the token and send the request again. `'safe'`: refresh, but send only a GET, HEAD or OPTIONS request again; a write rejects with its 401 and is never sent twice. `false`: neither. A request sent with an `Authorization` header of its own is never refreshed for. |
| `pinia` | `Pinia` | the active Pinia | Pinia instance the store is registered on. |
| `isServer` | `boolean` | `false` | Set during a server render; disables the background refresh timer. |
| `components` | `boolean \| string[]` | not registered | Register every entity component globally, or the named ones. |
| `translatorLocale` | `string` | `en` | Initial locale of the built-in translations (`en`, `de`, `fr`, `es`). |
| `ssr` | `boolean` | `true` | Whether a server renders the app, which decides what is stored where (see Notes). `false` keeps everything in `localStorage` and reads or writes no cookie, unless the browser has no usable `localStorage`: the values then fall back to cookies. |
| `onHydrated` | `(callback: () => void) => void` | when the app has mounted | With `ssr`, when the last known user may be shown: call the callback once the server-rendered markup is hydrated. For an app whose root component suspends. |
| `cookieGet` / `cookieSet` / `cookieUnset` | functions | `universal-cookie` | Cookie access for the values kept in cookies; pass your framework's when it owns cookies (Nuxt `useCookie`). |
| `cookiePrefix` | `string` | none | Prepended verbatim to every store cookie name (`flame_` writes `flame_access_token`), to the cross-tab refresh lock and to every `localStorage` key (`flame_authup.id_token`). For two apps whose cookies or `localStorage` reach each other but that keep separate sessions. `cookieGet` / `cookieSet` / `cookieUnset` receive the prefixed name. |
| `cookiePath` | `string` | `/` | Path the store cookies are written with. Every Authup surface on one origin must pass the same value. A path other than `/` is part of the `localStorage` keys (`authup:/ui.id_token`). |
| `cookieSecure` | `boolean` | whether the document is https | Mark the store cookies `Secure`. A server render cannot tell, so pass the request's scheme there. |
| `cookieSession` | `boolean` | `false` | Authenticate on the server's `HttpOnly` session cookie instead of a token pair. Only works on the API's own origin. |
| `preferences` | `{ locale?: Ref<string>, colorMode?: Ref<string> }` | none | Refs synced with the account's UI preferences. |
| `hydrationStore` | `HydrationStore` | none | Bucket for the server-to-client handoff. |
| `realtime` / `realtimeURL` | `boolean` / `string` | off / `baseURL` | Install the socket manager. |

## API

| Export | Kind | Purpose |
|---|---|---|
| `install`, default export | function, plugin | Installs store, HTTP client, translator and validation defaults |
| `injectStore`, `storeToRefs`, `StoreAuthStatus`, `StoreAuthOrigin` | functions, enums | The session store and its states |
| `injectHTTPClient` | function | The provided `@authup/core-http-kit` client |
| `injectStoreDispatcher`, `StoreDispatcherEventName` | function, enum | Store events, such as `SESSION_EXPIRED` after a refused background refresh or a logout in another tab |
| `usePermissionCheck`, `usePermissionCheckState` | composables | Reactive permission verdicts |
| `createPKCE`, `createState`, `buildAuthorizeURL`, `buildEndSessionURL`, `buildConsoleLoginURL` | functions | OAuth2 and OIDC URLs |
| `saveAuthorizationRequest`, `loadAuthorizationRequest`, `clearAuthorizationRequest` | functions | The pending authorization request in `sessionStorage` |
| `createCookieRef`, `createColorMode`, `LOCALE_COOKIE`, `COLOR_MODE_COOKIE` | functions, constants | Cookie-backed preference refs |
| `buildVuecsInstallOptions` | function | Icon preset and translated defaults for `app.use(vuecs, ...)` |
| `useTranslation`, `useErrorTranslator` | composables | Translations from `@authup/i18n`; an app makes them follow `@vuecs/locale` with `@ilingo/vuecs`'s `syncLocale(app)` |
| `AAuthApp`, `AAuthShell`, `AAccountShell`, `ALanguageSwitcherDropdown`, `AColorModeSwitcher`, `APagination`, `ASearch` | components | Shells and utilities |
| `Options`, `HydrationStore`, `StorePreferences`, `StoreLogoutOptions` | types | Option shapes |

The full component reference is at [authup.org](https://authup.org).

## Notes

- **Cookie mode is for the API's own origin only.** The session cookie is `SameSite=Strict` and the server also demands `Sec-Fetch-Site: same-origin`, so `cookieSession: true` against an API on another origin signs nobody in. In that mode the store keeps no token, id token or user anywhere.
- **`ssr` decides what is stored where.** A server render reads cookies only, so only what it needs is a cookie:

  | Value | `ssr: true` (default) | `ssr: false` |
  |---|---|---|
  | access token, its expire date, refresh token | cookie | `localStorage` |
  | management realm (`realm_management`) | cookie | `localStorage` |
  | id token | `localStorage` | `localStorage` |
  | last known user (`id`, `name`, `displayName`, `email`) | `localStorage` | `localStorage` |

  The `localStorage` keys are `<cookiePrefix>authup.<name>`. A browser without a usable `localStorage` keeps the values in cookies either way, the user excepted. Nothing is moved when the option changes: with `ssr: false` the app starts signed out once and the cookies stay untouched.
- **The stored user is the last known user, not a session.** `store.user` is set from it when a token is stored (at install with `ssr: false`, after the app mounted with `ssr: true`), while `store.status` still reads `restoring`. The record is replaced by the token's subject once the session resolved and removed when it ends.
- **A session is committed only for a token the server reports `active`.** A revoked or expired access token falls through to a refresh instead of being committed as a live session.

## License

Made with 💚

Published under the [Apache 2.0 License](./LICENSE).
