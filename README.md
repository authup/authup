<p align="center">
    <img src="./.github/assets/logo.svg" alt="Authup logo: a periwinkle-to-rose keyhole on a translucent tile" width="128" height="128" />
</p>

<h1 align="center">Authup</h1>

<p align="center">
    <b>Login for your app, and control over which records each user may see.</b><br>
    Self-hosted identity and access management: OAuth 2.0 and OpenID Connect, second factors,<br>
    external logins, and permissions for Authup's own data and for yours.
</p>

<p align="center">
    <a href="https://github.com/authup/authup/actions/workflows/main.yml"><img src="https://github.com/authup/authup/actions/workflows/main.yml/badge.svg" alt="CI" /></a>
    <a href="https://www.npmjs.com/package/authup"><img src="https://img.shields.io/npm/v/authup?label=npm" alt="npm version" /></a>
    <a href="https://snyk.io/test/github/authup/authup"><img src="https://snyk.io/test/github/authup/authup/badge.svg" alt="Known vulnerabilities" /></a>
    <a href="./LICENSING.md"><img src="https://img.shields.io/badge/license-AGPL--3.0%20%2F%20Apache--2.0-blue" alt="License: AGPL-3.0 for apps, Apache-2.0 for packages" /></a>
</p>

<p align="center">
    <a href="#why-authup"><b>Why Authup</b></a>
    ·
    <a href="#usage">Usage</a>
    ·
    <a href="#use-it-from-any-language">Integrate</a>
    ·
    <a href="#query-the-api">Query</a>
    ·
    <a href="#sdks">SDKs</a>
    ·
    <a href="https://authup.org">Documentation</a>
</p>

<p align="center">
    <img src="./.github/assets/demo.gif" alt="Alice signs in to a sales app through Authup and sees the 13 active deals of her company, worth 1,306,200 euros. In the Authup admin console, an admin adds the rule that the region is Europe to a policy. Back in the app, her list shrinks to 4 deals and the total to 257,700 euros, without a change to the app." width="100%" />
</p>

<p align="center">
    <b>Try it yourself:</b> the <a href="https://github.com/authup/demo">demo</a> starts Authup and the sales app from the clip with one Docker command.
</p>

---

> [!NOTE]
> If you find Authup useful, please consider giving it [a star on GitHub](https://github.com/authup/authup). Thanks! ⭐

## Why Authup?

A login alone gives your application a user and perhaps a list of roles. Authup also decides which records each user may see. It does this for its own users, roles and sessions, and your services can use the same rules for their data:

| | Works from |
|---|---|
| **Lists of users, roles and sessions** that contain only what the caller may see | Any language, over the REST API |
| **One decision about your data**: may this user edit this project? | Any language, over HTTP ([AuthZEN](https://openid.net/specs/authorization-api-1_0.html)) |
| **Lists of your own data**, filtered in your database query | JavaScript and TypeScript |

In TypeScript, once you have the evaluator of the signed-in user, the filter for your own list is one call:

```typescript
const scope = await scopeReadQuery(query, authorization, { names: ['project_read'] });
// a user limited to the active projects of their own tenant:
// WHERE realmId = <tenant> AND status = 'active'
```

The rule lives in Authup, not in your endpoints: change the policy in the admin console, and the result follows without a change to your code.

[Why Authup?](https://authup.org/getting-started/why) explains when it fits and how it differs from Keycloak, authentik and Zitadel.

### What you get

| Concern | With Authup |
|---|---|
| **Sign-in** | Hosted login, consent, registration, password recovery and device verification pages, with TOTP, recovery codes, email codes and passkeys as a second factor |
| **Protocols** | OAuth 2.0 and OpenID Connect: authorization code with PKCE, client credentials, rotating refresh tokens, device authorization, discovery, userinfo, logout |
| **External logins** | Any OAuth2 or OpenID Connect provider (presets for GitHub, Google and others) and LDAP, linkable to existing accounts |
| **Authorization** | Permissions granted to roles, users and clients, each scoped to a realm and optionally guarded by policies (attributes, identity, time, ...) |
| **Tenants** | Realms, each with its own users, clients, roles and signing keys |
| **Data access** | A REST API with one query language for every collection: filters over relations and custom attributes, includes, time-bucketed counts, and a feed of entity changes |
| **Operations** | Admin and account consoles, a security event log, Prometheus metrics, and one image that scales out into separate replicas |

<p align="center">
    <img src="./.github/assets/architecture.svg" alt="Your applications (a web app with the authorization code flow and PKCE, a service with client credentials, a CLI with the device grant) sign in at Authup and receive tokens. One Authup process serves the OAuth2 and OpenID Connect endpoints, the realm signing keys, the management API and the auth, admin and account consoles on one origin, backed by PostgreSQL or MySQL and optionally Redis. Applications send the access token as a Bearer header to your APIs, which verify it with the realm's published keys or by introspection. For more traffic the same image runs as separate core, console and worker replicas." width="100%" />
</p>

### What sets Authup apart

- **Permissions become database filters.** The lists of the Authup API load only the rows the caller may see, and JavaScript and TypeScript services can filter their own tables the same way.
- **Login and authorization in one system.** Permissions are granted to roles, users and clients with a realm reach and optional policies, with no second service to keep in sync.
- **The same model runs in your services.** [`@authup/access`](https://github.com/authup/authup/tree/master/packages/access) evaluates the permissions Authup reports for a token with the server's own rules.
- **One query language for the whole API.** Filters with `and` / `or`, relations, sorting and paging work the same on every collection, not only on users, and 13 entities can be counted per hour, day or month. See the [comparison with Keycloak, authentik and Zitadel](https://authup.org/getting-started/comparison).
- **One process.** API, login pages and consoles start with `npx authup start` and split into replicas when you need them.

## Features

### Sign-in

- 👤 **Single sign-on**: sign in once, use every application of a realm
- 🔐 **Second factor**: TOTP, recovery codes, email codes and passkeys
- 👍 **Social login and identity brokering**: any OAuth2 or OpenID Connect provider, with presets for GitHub, Google, Facebook, Instagram and PayPal
- 📁 **LDAP**: sign in with directory accounts, linked to local users

### Protocols and authorization

- 📜 **Standard protocols**: OAuth 2.0 and OpenID Connect, with authorization code and PKCE, client credentials, rotating refresh tokens, device authorization and logout
- 🛡️ **Permissions and policies**: grant permissions to roles, users and clients, guarded by attribute, identity, time and realm policies
- 🧩 **Isomorphic permissions**: evaluate the same permissions in your UI, API and services

### Running it

- 🏢 **Realms**: separate tenants, each with its own users, clients, roles and signing keys
- 🖥️ **Consoles**: an admin console for every entity and an account console for end users, themable without a rebuild
- 🗂️ **Declarative provisioning**: seed realms, clients, roles and users from YAML or JSON files
- 🕵️ **Logging and monitoring**: a security event log with a dashboard, and Prometheus metrics
- 🏭 **Scaling**: one image that splits into API, console and worker replicas, with a Helm chart

### Building on it

- 🔎 **Queryable REST API**: filter, sort, join and page every collection with one query language, and count rows over time
- 📡 **Change events**: a resumable feed of entity changes, and live messages over Redis and socket.io
- 📚 **Client libraries**: a typed HTTP client, server adapters, and Vue and Nuxt components

## Usage

How to configure and set up Authup in detail is covered in the [deployment guide](https://authup.org/guide/deployment/).

### Quick start

```shell
npx authup@latest start
```

With no database configured, Authup falls back to SQLite and writes `db.sqlite` into the current directory. That is for trying things out, not for production.

It serves:

- API: `http://localhost:3000/`
- Auth console (login, consent, registration, password recovery): `http://localhost:3000/console/auth/`
- Admin console: `http://localhost:3000/console/admin`
- Account console: `http://localhost:3000/console/account`

Sign in to the admin console as `admin` with the password `start123` in the `master` realm, and change it. The bare-metal setup is described in the [bare-metal guide](https://authup.org/guide/deployment/bare-metal).

### Production

The recommended way to run Authup is the Docker image. One container runs the whole deployment against a PostgreSQL or MySQL database you already have:

```shell
docker run \
  -p 3000:3000 \
  -e PUBLIC_URL=http://localhost:3000 \
  -e DB_TYPE=postgres \
  -e DB_HOST=postgres.example.com \
  -e DB_PORT=5432 \
  -e DB_USERNAME=authup \
  -e DB_PASSWORD=secret \
  -e DB_DATABASE=authup \
  authup/authup:latest start
```

The image runs in production mode, which does not support SQLite, so it does not start until a server database is configured, through `DB_*` or a `db:` block in `authup.yml`. It serves the same paths as the quick start.

Rather than writing the deployment files by hand, run `npm create authup@latest`: a few prompts write a compose project, Helm values, a `docker run` env file or a bare-metal project. The container targets pin the image tag and the bare-metal project pins the `authup` dependency to the release the wizard belongs to; the Helm values name no tag, since the chart's `appVersion` owns it.

### Development

Install the workspace dependencies, build once, and start the development loop:

```shell
npm install
npm run build
npm run dev
```

This runs the experimental `authup dev` command: server-core and every console share `http://localhost:3000/`, the consoles use hot module replacement, and server-core runs directly from TypeScript source. `npm run test` and `npm run lint` run the test suite and the linter (after a build).

To work on the admin console against a standalone dev server instead, start it in a second terminal:

```shell
VITE_API_URL=http://localhost:3000 npm run dev --workspace=apps/client-admin-console
```

It listens on `http://localhost:5173/console/admin/`.

## Use it from any language

Authup speaks OAuth 2.0 and OpenID Connect, so the library you already use for "Sign in with ..." works with it, whatever your stack. Point it at the discovery document:

```text
http://localhost:3000/realms/master/.well-known/openid-configuration
```

<p align="center">
    <img src="./.github/assets/flow.svg" alt="Your application sends the browser to the hosted /authorize page with PKCE. The person signs in with a password, LDAP or an external provider, completes a second factor if one is enrolled, and consents once per application. Your application redeems the code at /token for an access and a refresh token. Your API verifies the access token and decides with grants: each grant is a permission, a realm reach of own, ownOrNull or any, and an optional policy." width="100%" />
</p>

### Protect your API

Verify the access token like any JWT, against the keys at the `jwks_uri` of the discovery document, or ask Authup about it with token introspection, which also returns the subject's permissions:

```shell
curl -d "token=$ACCESS_TOKEN" \
  -d "client_id=$CLIENT_ID" -d "client_secret=$CLIENT_SECRET" \
  http://localhost:3000/token/introspect
```

To introspect tokens issued to other clients, the calling client needs the `token_introspect` permission. Node, Socket.IO and Web `Request` servers can use a [server adapter](https://github.com/authup/authup/tree/master/packages/server-adapter-node) instead, which does both and caches the keys.

### Call the management API

Everything the admin console does goes through a REST API. Get a token with client credentials and call it:

```shell
curl -d "grant_type=client_credentials" \
  -d "client_id=$CLIENT_ID" -d "client_secret=$CLIENT_SECRET" \
  http://localhost:3000/token

curl -g -H "Authorization: Bearer $ACCESS_TOKEN" \
  "http://localhost:3000/users?page[limit]=20"
```

The OpenAPI document is served at `/docs/openapi.json`. From a terminal, `npx authup login` and `npx authup api user list` do the same without curl.

## Query the API

Every collection of the management API takes the same query parameters, based on [rapiq](https://github.com/tada5hi/rapiq), and every answer is limited to what the caller may read.

**Filter, join, sort and page.** Active users of the research department, newest first, with their realm:

```shell
curl -G http://localhost:3000/users \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  --data-urlencode "filter[active]=true" \
  --data-urlencode "filter[attributes.department]=research" \
  --data-urlencode "include=realm" \
  --data-urlencode "sort=-createdAt" \
  --data-urlencode "page[limit]=20"
```

Nested conditions use the expression form: `filter=and(eq(active,'true'),or(contains(name,'ad'),contains(displayName,'Ad')))`.

**Aggregate.** Logins per day:

```shell
curl -G http://localhost:3000/events/@stats \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  --data-urlencode "filter[name]=login" \
  --data-urlencode "filter[createdAt]=>=2026-12-01T00:00:00.000Z" \
  --data-urlencode "group=bucket(createdAt,day)" \
  --data-urlencode "aggregate=count"
```

Users, clients, roles, sessions and the other main collections answer `/@stats` too. Daily and monthly event counts are refreshed once a minute.

**Follow changes.** Two ways to learn that an entity was created, updated or deleted:

| | Delivery | Use it to |
|---|---|---|
| [`GET /events/@feed`](https://authup.org/guide/development/event-feed) | At least once, resumable by cursor within the retention (7 days by default) | Keep another system in sync, also after downtime |
| [Redis pub/sub and socket.io](https://authup.org/guide/development/live-events) | At most once, while connected; needs Redis, and a socket.io server you run | Refresh a screen or a cache immediately |

`GET /users/@schema` lists what a collection accepts. The [query language guide](https://authup.org/guide/development/api-query-language) covers the operators and their limits.

## SDKs

Optional packages for JavaScript and TypeScript, for when you want typed calls instead of raw HTTP:

| Package | For |
|---|---|
| [`@authup/core-http-kit`](https://github.com/authup/authup/tree/master/packages/core-http-kit) | A typed client for every endpoint, with token refresh |
| [`@authup/server-adapter-node`](https://github.com/authup/authup/tree/master/packages/server-adapter-node), [`-socket-io`](https://github.com/authup/authup/tree/master/packages/server-adapter-socket-io), [`-web`](https://github.com/authup/authup/tree/master/packages/server-adapter-web) | Token verification middleware for your APIs |
| [`@authup/server-adapter-redis`](https://github.com/authup/authup/tree/master/packages/server-adapter-redis) | Redis-backed result cache for the token verifier |
| [`@authup/access`](https://github.com/authup/authup/tree/master/packages/access) | Permission and policy evaluation in your own service |
| [`@authup/client-web-kit`](https://github.com/authup/authup/tree/master/packages/client-web-kit), [`@authup/client-web-nuxt`](https://github.com/authup/authup/tree/master/packages/client-web-nuxt) | Vue components and a Nuxt module for sign-in and administration |

The other workspaces under [`apps/`](apps) and [`packages/`](packages) make up Authup itself; each has its own README.

## Contributing

Before starting to work on a pull request, it is important to review the guidelines for
[contributing](./CONTRIBUTING.md) and the [code of conduct](./CODE_OF_CONDUCT.md).
These guidelines will help to ensure that contributions are made effectively and are accepted.

## Citation

If you use Authup in academic work, please cite it. Citation metadata is maintained in
[`CITATION.cff`](./CITATION.cff): GitHub renders a **"Cite this repository"** button from it.

Authup is archived on [Zenodo](https://doi.org/10.5281/zenodo.20836542), which mints a DOI for
each release. The badge below resolves to the **concept DOI**: it always points to the latest
version; to cite a specific release, use that version's DOI from the
[Zenodo record](https://doi.org/10.5281/zenodo.20836542).

[![DOI](https://zenodo.org/badge/380934910.svg)](https://doi.org/10.5281/zenodo.20836542)

Example (BibTeX):

```bibtex
@software{placzek_authup,
  author    = {Placzek, Peter},
  title     = {Authup},
  url       = {https://github.com/authup/authup},
  doi       = {10.5281/zenodo.20836542},
  publisher = {Zenodo}
}
```

## License

Made with 💚

Authup is dual-licensed:

- All **applications** under [apps/](apps) (the CLI, core and console services,
  and client bundles) are published under the [AGPL-3.0](./LICENSE). A
  commercial license is available for organizations that cannot meet the AGPL's
  conditions.
- All **packages** under [packages/](packages) (client libraries, SDKs, server adapters, shared kits)
  remain under the permissive [Apache 2.0 License](packages/kit/LICENSE): integrating your own
  application with an Authup server never subjects it to the AGPL.

See [LICENSING.md](./LICENSING.md) for details, or contact **contact@tada5hi.net** for commercial licensing.
