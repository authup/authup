<p align="center">
    <img src="https://raw.githubusercontent.com/authup/authup/master/.github/assets/logo.svg" alt="Authup logo" width="96" height="96" />
</p>

<h1 align="center">@authup/api-token</h1>

<p align="center">
    <b>API tokens your app stores itself, with Authup's permissions and policies.</b><br>
    An Authup server is optional.
</p>

<p align="center">
    <a href="https://www.npmjs.com/package/@authup/api-token"><img src="https://img.shields.io/npm/v/@authup/api-token" alt="npm version" /></a>
    <a href="https://github.com/authup/authup/actions/workflows/main.yml"><img src="https://github.com/authup/authup/actions/workflows/main.yml/badge.svg" alt="CI" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="License: Apache-2.0" /></a>
</p>

<p align="center">
    <a href="#installation"><b>Installation</b></a> · <a href="#usage">Usage</a> · <a href="#what-a-token-may-do">Rules</a> · <a href="#api">API</a> · <a href="https://authup.org">Documentation</a>
</p>

---

## Why @authup/api-token?

A service that checks permissions with [`@authup/access`](https://github.com/authup/authup/tree/master/packages/access) needs a caller with grants. This package gives it one for a token the app keeps in its own database, so scripts and integrations work without an Authup server. The service cannot tell the difference: it receives the same `ActorContext`, realm reach and list queries included.

It is not an OAuth2 access token, and Authup's own server does not use it. HTTP, users and storages are the app's.

## Installation

```shell
npm install @authup/api-token @authup/access @repoly/memory
```

The package is ESM-only and needs Node.js `>=26.0.0`.

## Usage

```typescript
import type { Grant } from '@authup/access';
import { evaluateRecord } from '@authup/access';
import type { ApiToken } from '@authup/api-token';
import { ApiTokenService, StaticApiTokenVerifier } from '@authup/api-token';
import { MemoryEntityRepository } from '@repoly/memory';

export async function run() {
    // the first login: a token from the app's configuration
    const all: Grant[] = [
        { permission: { name: 'post_read' }, realmScope: 'any' },
        { permission: { name: 'post_update' }, realmScope: 'any' },
    ];
    const admins = await StaticApiTokenVerifier.create([
        {
            name: 'admin',
            value: 'a-long-secret-from-the-environment',
            grants: all,
        },
    ]);
    const admin = await admins.verify('a-long-secret-from-the-environment');

    // a token for a script that may edit the posts of one team
    const repository = new MemoryEntityRepository<ApiToken>({ uniqueProperties: [['hash']] });
    const tokens = new ApiTokenService({ repository, prefix: 'blog' });
    const { value } = await tokens.create({
        name: 'newsletter',
        grants: [{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [{ type: 'attributes', query: { team: 'news' } }],
        }],
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    }, admin!);

    // a request with it: undefined would mean another authenticator's credential
    const actor = await tokens.verify(value);

    const edit = (team: string) => evaluateRecord(actor!.permissionEvaluator, {
        name: 'post_update',
        realm: null,
        data: { attributes: { team } },
    });

    await edit('news');

    return edit('sports').then(() => 'allowed', () => 'refused');
}
```

A token is of its creator's realm. Without one it reaches a record only with `realmScope: 'any'`; the default, `own`, needs a realm.

### Storage

The app brings a [repoly](https://github.com/tada5hi/repoly) repository of `ApiToken`: `@repoly/typeorm` or `@repoly/drizzle` for a database, `@repoly/memory` as above for a test.

- Make `id` a uuid primary key and `hash` a unique one.
- Store `grants` as JSON.
- Store every `creator...` property in a column of its own, as data and not as a relation. A token whose `creatorRealmId` or `creatorClientId` the database drops decides without it.
- `createdAt`, `expiresAt` and `lastUsedAt` are epoch milliseconds, beyond 32 bits. Where a driver answers a 64-bit integer as a string, turn it into a number.

### Created by an Authup login

The creator then is the login's identity and a snapshot of what it holds, definitions included. `token: null` says that it is a login:

```typescript
import { buildAuthorizationSnapshot } from '@authup/access';

const creator = {
    identity,
    name: 'Anna',
    snapshot: await buildAuthorizationSnapshot({ catalog, grants: introspection.permissions }),
    token: null,
};

const grants = await tokens.getDelegableGrants(creator); // what to offer in a form
```

For a request made with a token, pass the actor itself as the creator. A stored token creates no tokens and is refused; one of the configuration may.

### Acting as the creator

With `actsAsCreator: true` the token acts as the user or client creating it, so a rule such as "only your own posts" matches. `actor.token` still names the token, for a log or an audit entry.

```typescript
const tokens = new ApiTokenService({
    repository,
    prefix: 'blog',
    resolveCreatorSnapshot: async (creator, signal) => {
        const user = await users.find(creator.id, { signal });

        return user?.active ? buildSnapshot(user) : null;
    },
});

const { token, value } = await tokens.create({
    name: 'laptop',
    actsAsCreator: true,
    grants: await tokens.getDelegableGrants(creator, { actsAsCreator: true }),
}, creator);
```

- The package cannot know what Authup changed about the creator, so the app says. `resolveCreatorSnapshot` is asked on every verification and nothing is cached: the token has only those of its grants the creator could still pass on, and gets them back with the creator. A grant is kept or dropped whole, never narrowed. `null` refuses the token, a failure rejects with an `UpstreamError`.
- With `resolveCreatorSnapshot: 'unchecked'` nobody is asked, and the token keeps its grants until it expires or is revoked. Without either, no such token is created or accepted.
- Being the creator adds no grant. **An app that lets a user do something by identity alone, without asking the evaluator, lets the token do it too.** Check `actor.token` there.
- A stored token without its creator's type and id, or without a boolean `actsAsCreator`, is refused. Map 0 and 1 where your database has no booleans.

## What a token may do

A token gets a grant only where one of its creator's grants covers it:

- It names the same permission, reaches no further, and carries every restriction of that one grant. It may add more.
- The restrictions of a grant are its own policies and those of the permission's definition. Authup's default policy adds none.
- A policy that reads who asks (an identity type, a client) is passed on only to a token acting as its creator. For any other token, a grant with one is refused, and so is a grant with a policy type this package does not know.
- A token is always of its creator's realm.
- It takes at most 200 grants of 50,000 characters together, nested 32 levels deep. A policy with `$regex` is taken only as the creator is bound by it, since a pattern can block the process.

**Grants are fixed at creation.** A token never gets more, and one not acting as its creator keeps them until it expires or is revoked, whatever its creator holds later.

`getMany` answers `{ data, meta }`, a page of tokens and the total. It takes a query of [rapiq](https://github.com/tada5hi/rapiq), such as `{ filters: { creatorId: user.id }, sorts: '-createdAt', pagination: { limit: 20 } }`, and lists the oldest first unless that sorts. A query naming `hash` is refused.

**`getMany`, `getOne` and `revoke` take no caller.** They answer and revoke any token, so your app decides who may, and whether a caller may create one at all. To keep a permission from every token, leave its grants out of the creator's snapshot.

## API

| Export | Kind | Purpose |
|---|---|---|
| `ApiTokenService` | class | `create`, `verify`, `getMany`, `getOne`, `revoke`, `getDelegableGrants` |
| `IApiTokenService` | interface | What `ApiTokenService` implements |
| `StaticApiTokenVerifier` | class | `verify` for the tokens of a configuration, which `StaticApiTokenVerifier.create(tokens)` checks |
| `IApiTokenVerifier` | interface | `verify(value, signal?)`, which both classes have |
| `IApiTokenRepository` | interface | An `IEntityRepository<ApiToken>` of [repoly](https://github.com/tada5hi/repoly) |
| `IClock` | interface | The source of time, passed as `clock`, for a test |
| `ApiTokenError` | class | A refused value: `invalid_token`, `expired_token` or `inactive_token`, each a 401 |

A value is `<prefix>_` and 32 random bytes. Only its SHA-256 is stored. `verify` answers the `ActorContext` of the request, or `undefined`, without a read, for a value without the prefix, so another authenticator can take it. Look up static tokens first if one of them starts with the prefix. `lastUsedAt` is written about once a minute and never delays a request.

## License

Apache-2.0. See [LICENSE](./LICENSE).
