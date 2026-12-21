# Client-Web-Kit

`@authup/client-web-kit` is the headless client: the session store, the HTTP
client and permission checks. The **lists**, **forms** and **records** for all
[resources](../core-kit/api-reference) of the ecosystem come from
`@authup/client-web-components`, which builds on it.

## Installation

Add the package as a dev-dependency to the project.

```sh
npm install @authup/client-web-kit @authup/client-web-components --save-dev
```

## Configuration

Create a file in the plugins folder (e.g. `plugins/authup.ts`) to integrate it into the application.

```typescript
import { install } from '@authup/client-web-kit';
import { install as installComponents } from '@authup/client-web-components';
import { createApp } from 'vue'

const app = createApp({
  /* root component options */
});

app.use(install, {
    baseURL: 'http://localhost:3000'
});
app.use(installComponents);
```

### Options

`baseURL` is the only required option. These decide how the session behaves:

| Option | Type | Default | Description |
|---|---|---|---|
| `timeout` | `number` | `30000` | How long a request of the kit's own client waits for an answer, in milliseconds. `0` disables it. A client you pass as `httpClient` keeps its own timeout. A refresh that times out keeps the session, like any outage. |
| `retry` | `boolean \| 'all' \| 'safe'` | `true` | What happens to a request the API refused as unauthenticated. `true` or `'all'`: refresh the token and send the request again. `'safe'`: refresh, but send only a GET, HEAD or OPTIONS request again, so a write is never sent twice: it rejects with its 401, and the next call succeeds. `false`: neither. |
| `ssr` | `boolean` | `true` | Whether a server renders the app. `true` keeps the tokens and the management realm in cookies, which a server render can read; `false` keeps everything in `localStorage` and touches no cookie, unless the browser has no usable `localStorage`. See [Session](./session.md#where-the-session-is-stored). |
| `cookiePrefix` | `string` | none | Prepended to every session cookie name, to the cross-tab refresh lock and to every `localStorage` key. Set it when two apps whose cookies or `localStorage` reach each other keep separate sessions. |

A request you send with an `Authorization` header of its own (the `authorizationHeader` option of
a call) is never refreshed for: it rejects with its error.

The complete list is in the package README.
