# Web

The Web server adapter provides a transport-neutral primitive for HTTP services that operate on the standard
`Request` object (routup v5, Hono, Elysia, Bun.serve, raw Web `fetch` handlers, ...).

It does **not** ship a middleware factory. The package exposes a single `verifyRequest(request, options)` helper.
Your handler decides what to do with the result.

## Installation

Add the package as a dependency to the project.

```sh
npm install @authup/server-adapter-web --save
```

## verifyRequest

```typescript
import { verifyRequest } from '@authup/server-adapter-web';
import { TokenVerifier } from '@authup/server-adapter-kit';

const tokenVerifier = new TokenVerifier({
    baseURL: 'http://localhost:3000/',
    creator: {
        type: 'user',
        name: 'admin',
        password: 'start123',
    },
});
```

::: warning Foreign-token introspection needs a grant
Remote verification introspects tokens that were issued to other clients.
The identity behind `creator` must hold the `token_introspect` permission,
or every foreign token is reported as inactive. Tokens issued to the
creator's own client need no grant.
:::

Contract:

| Header / fallback state              | Result                                         |
|--------------------------------------|------------------------------------------------|
| No `Authorization` and no fallback   | resolves with `undefined`                      |
| Valid `Bearer <token>` and verify ok | resolves with `TokenVerificationData`          |
| Malformed `Authorization` header     | rejects with `BearerTokenMalformedError`       |
| `tokenVerifier.verify` rejects       | rejects with the underlying verifier error     |
| authup does not answer in time       | rejects with `UpstreamTimeoutError`            |
| authup is unreachable or failing     | rejects with `UpstreamError`                   |

The optional `tokenByRequest` callback runs only when the `Authorization` header is absent. The consumer
extracts the token from wherever they like (cookie, custom header, query string): the adapter does not parse cookies.

## Identity and actor

Install `@authup/core-http-kit` to read the catalog as below. The package builds the actor a service receives, without routup. It keeps no per-request state: the caller's
framework keeps the actor for the request (routup `event.store`, hono `c.set`, ...). An actor pins one catalog read for its life, so build one per request and never cache an actor across requests.

```typescript
import { AuthorizationCatalogCache } from '@authup/access';
import { Client, ClientAuthenticationHook, createClientTokenCreator } from '@authup/core-http-kit';
import { assertIdentity, buildActor } from '@authup/server-adapter-web';

// The client must be allowed to read `GET /authorization`. The hook
// fetches and renews its token with the client credentials flow.
const client = new Client({ baseURL: 'https://auth.example.com', timeout: 5_000 });
new ClientAuthenticationHook({
    tokenCreator: createClientTokenCreator(
        { id: process.env.AUTHUP_CLIENT_ID!, secret: process.env.AUTHUP_CLIENT_SECRET! },
        { client: { baseURL: 'https://auth.example.com', timeout: 5_000 } },
    ),
}).attach(client);

const catalogCache = new AuthorizationCatalogCache({ read: () => client.authorization.get() });

export async function handle(request: Request): Promise<Response> {
    const data = await verifyRequest(request, { tokenVerifier });
    const identity = data?.sub && data.sub_kind ?
        {
            type: data.sub_kind,
            id: data.sub,
            realmId: data.realm_id,
            realmName: data.realm_name,
            // a user names no client, as in the authup server
            clientId: data.sub_kind === 'client' ? data.sub : null,
            clientName: data.sub_kind === 'client' ? data.client_name : null,
        } :
        undefined;

    const actor = buildActor({ identity, grants: data?.permissions, catalogCache });

    const { id } = assertIdentity(actor.identity);
    await actor.permissionEvaluator.evaluate({ name: 'post_read' });

    return new Response(`hello ${id}`);
}
```

| Helper | Purpose |
|---|---|
| `assertIdentity(identity)` | Returns the identity, throws `UnauthorizedError` when `undefined` |
| `buildActor({ identity?, grants?, catalogCache? })` | An `ActorContext`; the evaluator is built on the first evaluation |

Without a `catalogCache` every evaluation is denied. `grants` are the token's own `permissions`
(wire form), passed to the evaluator as they are. `actor.grants()` resolves them against the catalog
to `PermissionPolicyBinding`s, lazily and once; `narrowGrants` keeps only the grants those bindings name.

When the catalog cannot be read, an evaluation and `actor.grants()` reject with `UpstreamError`
(`upstream_error`, HTTP 502), or with `UpstreamTimeoutError` (`upstream_timeout`, HTTP 504) when the
read ran out of time. The original failure is the `cause`: a `401` authup answered to your own client
is never the status of your caller's request. The next evaluation reads the catalog again. A
`timeout` (milliseconds) bounds one request, not the whole read: the hook fetches the token over the
token creator's own client, so set it on both.

## Key caching

Local verification (no `creator`) caches each signing key per realm and key id for 5 minutes, in
process memory whatever token `cache` is set, since a `CryptoKey` cannot be serialized. An unknown key id is always fetched and failed fetches are never cached, so a key rotation needs
no restart, and a disabled or deleted key keeps verifying for at most the TTL. Concurrent lookups of one
key share a single fetch, which fails after 10 seconds (`jwkCache.timeout`) so a stalled request to the auth server
cannot hold up later verifications. The fetch is also bounded by the verifier's `timeout` (see [Timeouts](#timeouts)),
so the smaller of the two wins. Tune or disable the cache on the `TokenVerifier`:

```typescript
const tokenVerifier = new TokenVerifier({
    baseURL: 'http://localhost:3000/',
    jwkCache: { ttl: 600, timeout: 5 },
});

// fetch the signing key for every verification
const uncachedVerifier = new TokenVerifier({
    baseURL: 'http://localhost:3000/',
    jwkCache: false,
});
```

## Token caching

A `TokenVerifier` verifies every request anew unless you pass a `cache`. With one, each result is
kept until the token expires and served without asking authup again, so it outlives a disabled
signing key (local verification) or a revoked token (remote verification, with `creator`).
`maxRemoteCacheTTL` bounds how long an introspection answer is kept. Pass a `MemoryTokenCache`
for one process, or a `RedisTokenCache` from `@authup/server-adapter-redis` to share results
between processes:

```typescript
import { TokenVerifier } from '@authup/server-adapter-kit';
import { RedisTokenCache } from '@authup/server-adapter-redis';

const tokenVerifier = new TokenVerifier({
    baseURL: 'http://localhost:3000/',
    cache: new RedisTokenCache('redis://127.0.0.1:6379'),
});
```

Entries of a cache passed in are kept under a namespace, by default `authup:local:<baseURL>` or
`authup:remote:<baseURL>`, so a local and a remote verifier of one deployment never answer with each
other's results. Verifiers sharing a `cacheNamespace` must be configured identically.

Remote verification introspects with the token `creator` mints and keeps it until authup answers
`401`; it then mints a new one and asks once more. An inactive token is rejected with
`inactive_token` and an introspection answered 400 with `invalid_token`. Any other failed
introspection, a failed mint, an unreachable authup and a key fetch failing other than with 404
or answering no usable key reject with `UpstreamError` (`upstream_error`, HTTP 502), carrying the
original failure as `cause`. When authup answered the introspection, the message names the status.

## Timeouts

A `TokenVerifier` bounds every request a verification makes, the introspection request and the key
fetch, by its `timeout` in seconds (default 10). A verification that runs out of time rejects with an
`UpstreamTimeoutError` (`upstream_timeout`, HTTP 504), never with a `JWTError`, so "authup did not
answer" is never mistaken for "the token is invalid". A cached key load is bounded by both `timeout`
and `jwkCache.timeout`, so the smaller one wins: `timeout: 30` with the default key cache still stops
the load after 10 seconds, and rejects the same way.

Remote verification mints its introspection token with the `creator`'s own client, which the
verifier's `timeout` does not reach. Set that client's `timeout` too, in milliseconds:

```typescript
import { createClientTokenCreator } from '@authup/core-http-kit';
import { isUpstreamTimeoutError } from '@authup/errors';
import { TokenVerifier } from '@authup/server-adapter-kit';
import { verifyRequest } from '@authup/server-adapter-web';

const tokenVerifier = new TokenVerifier({
    baseURL: 'http://localhost:3000/',
    timeout: 5,
    creator: createClientTokenCreator(
        { id: 'my-api', secret: 'my-api-secret' },
        { client: { baseURL: 'http://localhost:3000/', timeout: 5_000 } },
    ),
});

export async function handle(request: Request): Promise<Response> {
    try {
        const data = await verifyRequest(request, { tokenVerifier });
        if (!data) {
            return new Response(null, { status: 401 });
        }

        return new Response(`hello ${data.sub}`);
    } catch (e) {
        if (isUpstreamTimeoutError(e)) {
            return new Response(null, { status: 503 });
        }

        return new Response(null, { status: 401 });
    }
}
```

`verify(token, { signal })` aborts one verification with your own signal: it rejects with the
signal's reason as is and cancels its introspection request. A key fetch shared with other
verifications is not cancelled; the aborted call only stops waiting for it. The adapters do not
pass a signal on their own.

## Capability tokens

A `TokenVerifier` denies every [capability token](../../../guide/user/token-exchange.md) unless it
is built to verify them. The `capability` option turns a verifier into one that accepts only
`kind=capability_token` tokens naming the given audience, and nothing else, access tokens included:

```typescript
const capabilityVerifier = new TokenVerifier({
    baseURL: 'http://localhost:3000/',
    capability: { audience: 'storage' },
});

const data = await capabilityVerifier.verify(token);
// data.cap, data.act, data.sub
```

| Option | Value |
|---|---|
| `capability.audience` | The audience this resource server accepts tokens for. Required. |

It verifies locally only: introspection reports a capability token as inactive, so the constructor
throws when `capability` is combined with `creator`. Use one verifier per audience, separate from
the one that verifies access tokens.

## Certificate-bound tokens

If verification returns a token with `cnf.x5t#S256`, `verifyRequest` fails
closed unless `certificateThumbprintByRequest` returns the same base64url
SHA-256 thumbprint of the leaf certificate's DER encoding:

```typescript
const data = await verifyRequest(request, {
    tokenVerifier,
    certificateThumbprintByRequest: (request) =>
        trustedProxyCertificateThumbprint(request),
});
```

The callback is the application's TLS/proxy trust boundary. Derive its result
from a direct TLS connection or a header that a trusted private proxy always
removes and overwrites; do not return an unchecked public request header. The
adapter compares the thumbprint only and deliberately does not repeat the
authorization server's certificate-chain validation.

Enforcement lives inside `TokenVerifier.verify()` itself: the helper only
forwards a lazy thumbprint provider. Calling `verify(token)` directly on a
bound token therefore also fails closed; pass the presented thumbprint via
`verify(token, { certificateThumbprint })` (a value or a provider, invoked
only when the token carries a `cnf` binding).

## Routup v5

```typescript
import { verifyRequest } from '@authup/server-adapter-web';
import { useCookie } from '@routup/basic/cookie';
import { CookieName } from '@authup/core-http-kit';

router.use(async (event) => {
    const data = await verifyRequest(event.request, {
        tokenVerifier,
        tokenByRequest: () => useCookie(event, CookieName.ACCESS_TOKEN),
    });
    if (data) {
        event.context.identity = data;
    }
});
```

## Hono

```typescript
import { verifyRequest } from '@authup/server-adapter-web';
import { getCookie } from 'hono/cookie';
import { CookieName } from '@authup/core-http-kit';

app.use('*', async (c, next) => {
    const data = await verifyRequest(c.req.raw, {
        tokenVerifier,
        tokenByRequest: () => getCookie(c, CookieName.ACCESS_TOKEN),
    });
    if (data) {
        c.set('identity', data);
    }
    await next();
});
```
