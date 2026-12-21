# Session

Session management is handled via `pinia`. The tokens and the active management
realm are stored as cookies in the browser, so a server-side render can read
them from the request. The user is not stored: `resolve()` derives it from the
token introspection that validates the session anyway, and carries the id, name
and display name that identify the subject, plus the email address an avatar
hash is derived from.


## Login

To log a user into the application, use the `login` method provided by the injected store.  
Pass the user credentials and an optional `realmId` to authenticate the user.

```typescript
import { injectStore } from '@authup/client-web-kit';
import { defineComponent } from 'vue';

export default defineComponent({
    setup() {
        const store = injectStore();
        
        const submit = async () => {
            await store.login({
                name: '',
                password: '',
                realmId: '', // optional
            });
        }
        
        // ...
        
        return {
            submit
        }
    }
})
```

## Login helpers without the store

An application that keeps its own session can use the helpers of the authorization code flow alone.
The package is free of side effects and ships one file per module, so a bundler that imports only these
helpers leaves the store, Vue, Pinia, vuecs, ilingo and validup out of the bundle.

```typescript
import {
    buildAuthorizeURL,
    createPKCE,
    createState,
    saveAuthorizationRequest,
} from '@authup/client-web-kit';

const pkce = await createPKCE();
const state = createState();
const redirectUri = `${window.location.origin}/login/callback`;

saveAuthorizationRequest({
    state,
    code_verifier: pkce.code_verifier,
    redirect_uri: redirectUri,
    client_id: 'my-app',
});

window.location.href = buildAuthorizeURL({
    baseURL: 'https://auth.example.com',
    clientId: 'my-app',
    redirectUri,
    state,
    codeChallenge: pkce.code_challenge,
    codeChallengeMethod: pkce.code_challenge_method,
    prompt: 'select_account', // optional
});
```

The entry also exports `buildEndSessionURL`, `loadAuthorizationRequest`, `clearAuthorizationRequest`
and `resolveLoginRedirect`. The main entry exports the same functions.

`buildAuthorizeURL` sends no `prompt` unless given one. With `select_account`, a lingering session
offers "continue as / use another account" instead of continuing silently.

## Logout

To log the user out and clear the session, call the `logout` method from the injected store.
This will remove the session cookies and reset the authentication state.

```typescript
import { injectStore } from '@authup/client-web-kit';
import { defineComponent } from 'vue';

export default defineComponent({
    setup() {
        const store = injectStore();
        
        const submit = async () => {
            await store.logout();
        }
        
        // ...
        
        return {
            submit
        }
    }
})
```

## Where the session is stored

A server render can read cookies and nothing else, so the `ssr` option decides what the kit keeps
where. It defaults to `true`:

| Value | `ssr: true` (default) | `ssr: false` |
|---|---|---|
| access token, its expire date, refresh token | cookie | `localStorage` |
| management realm (`realm_management`) | cookie | `localStorage` |
| id token | `localStorage` | `localStorage` |
| last known user (`id`, `name`, `displayName`, `email`) | `localStorage` | `localStorage` |

Pass `ssr: false` for an application no server renders. The kit then reads and writes no cookie at
all, which keeps the tokens out of every request to the application's host. The one exception is a
browser without a usable `localStorage`, where the values fall back to cookies:

```typescript
app.use(install, {
    baseURL: 'http://localhost:3000',
    ssr: false
});
```

- The `localStorage` keys are `authup.<name>` (`authup.access_token`, `authup.user`), with
  `cookiePrefix` in front. A `cookiePath` other than `/` is part of the key
  (`authup:/ui.access_token`), so two deployments under different paths of one origin stay apart.
- A browser without a usable `localStorage` keeps the values in cookies either way, the user
  excepted.
- Nothing is moved when you change the option: the application starts signed out once, and the
  cookies stay for whoever else on the host reads them.
- With `cookieSession` no token, id token or user is stored anywhere. The management realm follows
  the table.

### The last known user

The store derives the user from the session, so after a page load `store.user` is `null` until
`resolve()` settled. To show the name earlier, the kit keeps the `id`, `name`, `displayName` and
`email` of the signed-in user in `localStorage` and puts it into the store when a token is stored:
at install with `ssr: false`, and once the application has mounted with `ssr: true`, since the
server-rendered markup holds no user. An application whose root component suspends passes
`onHydrated`, a function that receives a callback and calls it once hydration is over (the Nuxt
module does).

It is the last known user, not a session: `store.status` reads `restoring` until the session
resolved, and the record is then replaced by the token's subject. It is removed when the session
ends.

## Meta

To retrieve meta information about the session, import the pinia store with the function `injectStore`.

```typescript
import { injectStore } from '@authup/client-web-kit';
import { defineComponent } from 'vue';

export default defineComponent({
    setup() {
        const store = injectStore();
        
        console.log(store.status); // 'unauthenticated' | 'authenticating' | 'restoring' | 'authenticated'
        console.log(store.lastAuthOrigin); // 'login' | 'exchange' | 'restore' | null
        console.log(store.userId); // xxxx-xxxx-...
        console.log(store.realmId); // xxxx-xxxx-...
        console.log(store.realmName); // xxx
        console.log(store.user); // null | { id: 'xxxx-xxxx-...', name: 'xxx', displayName: 'xxx' | null, email: 'xxx' }
    }
})
```

`status` is presence-derived: `authenticated` means access token, realm and user
are all present (server-side validation stays `resolve()`'s job), while a
refresh-token-only session reads `restoring` until `resolve()` settles it. The
realm and the user are derived from the token introspection, so a restored
session reads `restoring` until `resolve()` has completed that round-trip, and a
session whose subject is not a user never reaches `authenticated`.
Compare `status` against `StoreAuthStatus.AUTHENTICATED` to ask whether a
session exists.
