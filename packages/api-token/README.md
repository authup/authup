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
import { evaluateRecord } from '@authup/access';
import type { ApiToken } from '@authup/api-token';
import { ApiTokenService, createApiTokenActor } from '@authup/api-token';
import { MemoryEntityRepository } from '@repoly/memory';

export async function run() {
    const repository = new MemoryEntityRepository<ApiToken>({ uniqueProperties: [['hash']] });
    const tokens = new ApiTokenService({ repository, prefix: 'blog' });

    // a token of the app itself, for a script that may edit the posts of one team
    const { value } = await tokens.create({
        name: 'newsletter',
        owner: null,
        grants: [{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [{ type: 'attributes', query: { team: 'news' } }],
        }],
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    // a request with it: undefined would mean another authenticator's credential
    const token = await tokens.verify(value);
    const actor = await createApiTokenActor(token!);

    const edit = (team: string) => evaluateRecord(actor.permissionEvaluator, {
        name: 'post_update',
        realm: null,
        data: { attributes: { team } },
    });

    await edit('news');

    return edit('sports').then(() => 'allowed', () => 'refused');
}
```

`owner: null` makes a token of nobody, whose grants nothing limits, so only the app's own code should pass it: a seed, a command, a deployment. That is also how the first token of an app comes about. A token without an owner has no realm and reaches a record only with `realmScope: 'any'`; the default, `own`, needs a realm.

### Storage

The app brings a [repoly](https://github.com/tada5hi/repoly) repository of `ApiToken`: `@repoly/typeorm` or `@repoly/drizzle` for a database, `@repoly/memory` as above for a test.

- Make `id` a uuid primary key and `hash` a unique one.
- Store `grants` as JSON.
- Store every `owner...` property in a nullable column of its own, as data and not as a relation. A token whose `ownerRealmId` or `ownerClientId` the database drops decides without it.
- `createdAt`, `expiresAt` and `lastUsedAt` are epoch milliseconds, beyond 32 bits. Where a driver answers a 64-bit integer as a string, turn it into a number.

### Created by a user

The token then has an `owner`, and `owner.grants` is what that owner holds. The permissions of your app, with the policies every holder is bound by, are the same for everybody and go to the service:

```typescript
import { buildAuthorizationSnapshot } from '@authup/access';

const tokens = new ApiTokenService({
    repository,
    prefix: 'blog',
    definitions: async () => (await buildAuthorizationSnapshot({ catalog: await loadCatalog(), grants: [] })).definitions,
});

// the caller must be signed in, not use an API token
if (actor.token) {
    throw new ForbiddenError();
}

const snapshot = await buildAuthorizationSnapshot({ catalog, grants: introspection.permissions });
const owner = { ...identity, name: 'Anna', grants: snapshot.grants ?? [] };

const grants = await tokens.getDelegableGrants(owner); // what to offer in a form

await tokens.create({ name: 'laptop', grants, owner });
```

`definitions` is a list or a function. The function is asked each time the grants of an owner are read, so let it answer from a cache. Without an Authup server, write one entry for each permission: `{ permission: { name: 'post_read' }, policies: [{ type: 'permissionBinding' }] }`. A grant of a permission without a definition cannot be passed on.

For a token of somebody else, such as a service account an admin sets up, name them as the `owner` with **their** grants, or with `grants: null` where your app vouches for those of the token.

**`create` does not know who calls, so your app decides before the call:**

- **Never pass the body of a request as it is.** Take `name`, `grants` and `expiresAt` from it, and `actsAsOwner` if you offer that. A caller who writes `owner.grants` gives themselves any permission.
- **Refuse a caller signed in by an API token.** A leaked token could otherwise create another one, which outlives its revocation.
- **Decide who may create a token for somebody else.** It can do what its owner may, which can be more than the caller may.

### Acting as the owner

With `actsAsOwner: true` the token acts as the user or client it belongs to, so a rule such as "only your own posts" matches. `actor.token` still names the token, for a log or an audit entry.

```typescript
const tokens = new ApiTokenService({
    repository,
    prefix: 'blog',
    definitions,
    resolveOwnerGrants: async (owner, signal) => {
        const user = await users.find(owner.id, { signal });

        return user?.active ? loadGrants(user) : null;
    },
});

const { token, value } = await tokens.create({
    name: 'laptop',
    owner,
    actsAsOwner: true,
    grants: await tokens.getDelegableGrants(owner, { actsAsOwner: true }),
});
```

- The package cannot know what Authup changed about the owner, so the app says. `resolveOwnerGrants` is asked on every verification and nothing is cached: the token has only those of its grants the owner could still pass on, and gets them back with the owner. A grant is kept or dropped whole, never narrowed. `null` refuses the token, a failure to load them or the definitions rejects with an `UpstreamError`.
- With `resolveOwnerGrants: 'unchecked'` nobody is asked, and the token keeps its grants until it expires or is revoked. Without either, no such token is created or accepted.
- Being the owner adds no grant. **An app that lets a user do something by identity alone, without asking the evaluator, lets the token do it too.** Check `actor.token` there.
- A stored token that lost part of its owner, or its boolean `actsAsOwner`, is refused. Map 0 and 1 where your database has no booleans.

## What a token may do

Unless `owner` or `owner.grants` is `null`, a token gets a grant only where one of its owner's grants covers it:

- It names the same permission, reaches no further, and carries every restriction of that one grant. It may add more.
- The restrictions of a grant are its own policies and those of the permission's definition. Authup's default policy adds none.
- A policy that reads who asks (an identity type, a client) is passed on only to a token acting as its owner. For any other token, a grant with one is refused, and so is a grant with a policy type this package does not know.
- A token is of its owner's realm.
- It takes at most 200 grants of 50,000 characters together, nested 32 levels deep, whoever owns it. Where the grants of an owner limit it, a policy with `$regex` is taken only as the owner is bound by it, since a pattern can block the process.

**Grants are fixed at creation.** A token never gets more, and one not acting as its owner keeps them until it expires or is revoked, whatever anybody holds later.

`getMany` answers `{ data, meta }`, a page of tokens and the total. It takes a query of [rapiq](https://github.com/tada5hi/rapiq), such as `{ filters: { ownerId: user.id }, sorts: '-createdAt', pagination: { limit: 20 } }`, and lists the oldest first unless that sorts. A query naming `hash` is refused.

**`getMany`, `getOne` and `revoke` take no caller.** They answer and revoke any token, so your app decides who may, and whether a caller may create one at all. To keep a permission from every token, leave its grants out of `owner.grants`.

## API

| Export | Kind | Purpose |
|---|---|---|
| `ApiTokenService` | class | `create`, `verify`, `getMany`, `getOne`, `revoke`, `getDelegableGrants` |
| `createApiTokenActor` | function | The `ActorContext` of a token `verify` answered, which `@authup/access` checks |
| `IApiTokenService` | interface | What `ApiTokenService` implements |
| `IApiTokenRepository` | interface | An `IEntityRepository<ApiToken>` of [repoly](https://github.com/tada5hi/repoly) |
| `IClock` | interface | The source of time, passed as `clock`, for a test |
| `ApiTokenError` | class | A refused value: `invalid_token`, `expired_token` or `inactive_token`, each a 401 |

A value is `<prefix>_` and 32 random bytes. Only its SHA-256 is stored. `verify` answers the token, or `undefined`, without a read, for a value without the prefix, so another authenticator can take it. **Give `createApiTokenActor` only what `verify` answered**: one of `getOne` or `getMany` may be expired, or hold grants its owner lost. `lastUsedAt` is written about once a minute and never delays a request.

## License

Apache-2.0. See [LICENSE](./LICENSE).
