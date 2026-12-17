# Architecture

Authup has three parts, which run together in one process or apart:

- **The API** signs people in, issues tokens, answers permission questions and manages all data. Only it and the worker use the database.
- **The consoles** are the pages people see: login, account (`/console/account`) and administration (`/console/admin`).
- **The worker** removes expired sessions and events, and counts events for the dashboard.

Each running API documents its endpoints under `/docs`. There are client libraries for [JavaScript](../sdks/javascript/) and [Python](../sdks/python/), and the [Vue components](../sdks/javascript/client-web-kit/) behind the consoles can be used in your own interface.

The examples below go from the smallest setup to the largest. The second to fourth can be combined, and each works with one process or with replicas.

## One process

Start here: a small product, an internal tool, a first production setup.

<ArchitectureFigure name="one-process" caption="One command, one address, one database." />

- The API, the login pages, both consoles and the background jobs share one process and one address.
- You back up one database. Redis is not needed while there is only one API process.

```shell
authup start
```

## An app with its own API

The most common case: a web app or mobile app, and a backend that holds your data.

<ArchitectureFigure name="app-and-api" caption="Your API stays in charge of its data. Authup tells it what the user may do." />

- The figure shows a person signing in. A service gets its token with its own credentials instead; steps 3 to 5 stay the same.
- The API verifies the token with the published keys of the realm, or asks Authup about it. Asking also returns the permissions.
- From any language, the API can [ask for one decision](./why#one-decision-about-your-data-from-any-language): may this user edit this project?
- In TypeScript, it can also [turn the permission into a filter](./why#lists-of-your-own-data-in-typescript), so step 5 loads only the rows the user may see.

## Several tenants

A product sold to many customers, or one platform for several departments.

<ArchitectureFigure name="tenants" caption="One Authup and one application, with separate users per customer." />

- Each customer is a realm with its own users, clients, roles and signing keys.
- The token names the realm, so your app knows which customer a request belongs to.
- A realm admin manages the users of their own realm and cannot change those of another.

## Existing accounts

People already have an account at work or with a provider such as Google.

<ArchitectureFigure name="external-logins" caption="Your apps connect once, to Authup. New login sources are added there, not in every app." />

- Signing in once is enough for every application of a realm.
- Roles can follow what the provider says about a person, for example their groups.
- [You decide for each provider](../guide/user/identity-providers#who-may-get-an-account) whether a first login may create an account.

## Separate replicas

More traffic, or no downtime while one machine is replaced.

<ArchitectureFigure name="replicas" caption="The same image in three roles. Only the API needs more replicas as traffic grows." />

- [Redis](../guide/deployment/configuration-server-core-redis) is required here. Without it, one API process could keep using a permission another one has just revoked, for up to 60 seconds.
- The [consoles](../guide/deployment/console-replicas) need no database. The sign-in addresses of the admin and account console still go to the API.
- On Kubernetes, the [Helm chart](https://github.com/authup/helm) sets up the three roles as separate workloads.

```shell
authup start core
authup start console
authup start worker
```
