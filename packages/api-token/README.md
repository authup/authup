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
npm install @authup/api-token @authup/access
```

The package is ESM-only and needs Node.js `>=26.0.0`.

## Usage

```typescript
import type { Grant } from '@authup/access';
import { evaluateRecord } from '@authup/access';
import {
    ApiTokenService,
    MemoryApiTokenRepository,
    createApiTokenActor,
    createStaticApiTokens,
} from '@authup/api-token';

export async function run() {
    // the first login: a token from the app's configuration
    const all: Grant[] = [
        { permission: { name: 'post_read' }, realmScope: 'any' },
        { permission: { name: 'post_update' }, realmScope: 'any' },
    ];
    const findStatic = await createStaticApiTokens([
        {
            name: 'admin',
            value: 'a-long-secret-from-the-environment',
            grants: all,
        },
    ]);
    const admin = findStatic('a-long-secret-from-the-environment')!;

    // a token for a script that may edit the posts of one team
    const tokens = new ApiTokenService({ repository: new MemoryApiTokenRepository(), prefix: 'blog' });
    const { value } = await tokens.create({
        name: 'newsletter',
        grants: [{
            permission: { name: 'post_update' },
            realmScope: 'any',
            policies: [{ type: 'attributes', query: { team: 'news' } }],
        }],
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    }, admin);

    // a request with it: undefined would mean another authenticator's credential
    const token = await tokens.verify(value);
    const { permissionEvaluator } = await createApiTokenActor(token!);

    const edit = (team: string) => evaluateRecord(permissionEvaluator, {
        name: 'post_update',
        realm: null,
        data: { attributes: { team } },
    });

    await edit('news');

    return edit('sports').then(() => 'allowed', () => 'refused');
}
```

A token without a realm reaches a record only with `realmScope: 'any'`; the default, `own`, needs a realm.

### Created by an Authup login

The creator then is the login's identity and a snapshot of what it holds, definitions included:

```typescript
import { buildAuthorizationSnapshot } from '@authup/access';

const creator = {
    identity,
    name: 'Anna',
    snapshot: await buildAuthorizationSnapshot({ catalog, grants: introspection.permissions }),
};

const grants = await tokens.getDelegableGrants(creator); // what to offer in a form
```

### Acting as the creator

With `isOwned: true` the token acts as the user or client creating it, so a rule such as "only your own posts" matches. Its `owner` is always the creator and never changes. `actor.token` still names the token, for a log or an audit entry.

```typescript
const options = { isOwned: true };
const { token, value } = await tokens.create({
    name: 'laptop',
    ...options,
    grants: await tokens.getDelegableGrants(creator, options),
}, creator);
```

- The owner adds no grant. An app that lets a user do something by identity alone, without asking the evaluator, lets the token do it too; check `actor.token` there.
- An owned token creates no tokens, and only a login creates an owned one.
- **The package cannot know that Authup disabled the owner or took a role away.** Pass `isOwnerActive(owner, signal)` to be asked on every verification: `false` refuses the token, a failure rejects with an `UpstreamError`. Nothing is cached. Without the hook, an owned token works until it expires or is revoked.

## What a token may do

A token gets a grant only where one of its creator's grants covers it:

- It names the same permission, reaches no further, and carries every restriction of that one grant. It may add more.
- The restrictions of a grant are its own policies and those of the permission's definition. authup's default policy adds none.
- A policy that reads who asks (an identity type, a client) is passed on only to a token acting as its creator. For any other token, a grant with one is refused, and so is a grant with a policy type this package does not know.
- A token of another realm than its creator's gets only grants that reach every realm.
- No token expires later than the token creating it.

A token keeps its grants until it expires or is revoked, whatever its creator holds later. Revoking a token does not revoke the ones it created; `createdBy` names them. Whether a caller may create, list or revoke tokens at all is your app's own check; name that permission in `undelegable` to keep it from every token.

## API

| Export | Kind | Purpose |
|---|---|---|
| `ApiTokenService` | class | `create`, `verify`, `getMany`, `getOne`, `revoke`, `getDelegableGrants` |
| `createApiTokenActor(token)` | function | The `ActorContext` of a request made with the token |
| `createStaticApiTokens(tokens)` | function | Actors of tokens from a configuration, looked up by value |
| `IApiTokenRepository` | interface | The storage your app implements; [`@authup/server-test-kit`](https://github.com/authup/authup/tree/master/packages/server-test-kit) has the suite it passes |
| `MemoryApiTokenRepository` | class | Tokens in the memory of one process |
| `ApiTokenError` | class | A refused value: `invalid_token`, `expired_token` or `inactive_token`, each a 401 |

A value is `<prefix>_` and 32 random bytes. Only its SHA-256 is stored. `verify` answers `undefined`, without a read, for a value without the prefix, so another authenticator can take it. `lastUsedAt` is written at most once a minute and never delays a request.

## License

Apache-2.0. See [LICENSE](./LICENSE).
