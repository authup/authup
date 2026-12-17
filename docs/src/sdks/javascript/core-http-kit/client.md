# API Client

The `Client` class provides an easy way to interact with the REST-API to manage domain resources.

## Configuration

To configure the API Client, the `baseURL` parameter for the driver config of the constructor should be set.

```typescript
import { Client } from '@authup/core-http-kit';

const client = new Client({
    baseURL: 'http://127.0.0.1:3000/'
});
```

## Domains

The `Client` exposes the following sub-API clients as instance properties:

| Property | API Class | Description |
|---|---|---|
| `token` | `OAuth2TokenAPI` | OAuth2 token operations |
| `authorize` | `OAuth2AuthorizeAPI` | OAuth2 authorization |
| `client` | `ClientAPI` | Client management |
| `clientPermission` | `ClientPermissionAPI` | Client-permission associations |
| `clientRole` | `ClientRoleAPI` | Client-role associations |
| `clientScope` | `ClientScopeAPI` | Client-scope associations |
| `identityProvider` | `IdentityProviderAPI` | Identity provider management |
| `identityProviderRoleMapping` | `IdentityProviderRoleMappingAPI` | Identity provider role mappings |
| `policy` | `PolicyAPI` | Policy management |
| `permission` | `PermissionAPI` | Permission management |
| `realm` | `RealmAPI` | Realm management |
| `role` | `RoleAPI` | Role management |
| `roleAttribute` | `RoleAttributeAPI` | Role attribute management |
| `rolePermission` | `RolePermissionAPI` | Role-permission associations |
| `scope` | `ScopeAPI` | Scope management |
| `user` | `UserAPI` | User management |
| `userInfo` | `OAuth2UserInfoAPI` | OAuth2 user info |
| `userAttribute` | `UserAttributeAPI` | User attribute management |
| `userPermission` | `UserPermissionAPI` | User-permission associations |
| `userRole` | `UserRoleAPI` | User-role associations |

Each property is named after the domain in `camelCase`.

For example:

```typescript
import { Client } from '@authup/core-http-kit';

const client = new Client(/* ... */);

const response = await client.realm.create({
    name: 'Test Realm'
});

console.log(response);
// { id: 'xxx', name: 'Test Realm', ... }
```

## Request & Responses

Nearly each domain API (e.g. `UserAPI`) exposes the same CRUD methods with few exceptions.
The most common methods are:
- `getOne`
- `getMany`
- `create`
- `update`
- `delete`

The response of a resource collection request always returns meta information about how many items (`total`) are available for the given
predicate(s) and which part of the data set is returned (`limit` & `offset`).

```typescript
import { Client } from '@authup/core-http-kit';

const client = new Client({
    /* ... */
});

const response = await client.role.getMany({
    page: {
        limit: 10,
        offset: 0
    }
});

console.log(response);
// {
//      meta: {total: 1, limit: 10, offset: 0},
//      data: [{id: 'xxx', name: 'admin', description: null}],
// }
```

The response of a single resource request mirrors that shape: the resource object under `data`,
response-scoped extras under `meta`.

```typescript
import { Client } from '@authup/core-http-kit';

const client = new Client({
    /* ... */
});

const response = await client.role.getOne('xxxx-xxxx-xxxx-xxxx');

console.log(response);
// {
//     data: {id: 'xxx', name: 'admin', description: null},
//     meta: { schema: { /* ... */ } },
// }
```

## Cancellation & Timeouts

Every method of every sub-API, plus `getJwks`, `getJwk` and
`getWellKnownOpenIDConfiguration`, takes one optional options argument as its
last parameter: `signal` aborts the call, `timeout` (milliseconds) bounds it
and overrides the client's own `timeout` for this call. `authorizationHeader`
sends the call with another credential than the client's own. Where a method already
takes an options object (`client.token.*`, `client.authorization.*`,
`client.key.delete`, the authenticator challenge calls), these keys ride in
that same object.

```typescript
import { Client, isClientErrorDueTimeout } from '@authup/core-http-kit';

const client = new Client({ baseURL: 'http://127.0.0.1:3000/', timeout: 10_000 });

const controller = new AbortController();

try {
    const { data } = await client.role.getMany(
        { pagination: { limit: 10 } },
        { signal: controller.signal, timeout: 2_000 },
    );
} catch (e) {
    if (isClientErrorDueTimeout(e)) {
        // the call ran past 2 seconds
    }
}
```

An aborted call rejects with a client error whose `code` is `ECONNABORTED`, a
timed-out one with `ETIMEDOUT`.

## Query Capability Discovery

The grammar of the five query parameters, and the vocabulary each entity
accepts, are documented at the REST level under
[Query Language](../../../guide/development/api-query-language) and
[Query Reference](../../../guide/development/api-query-reference). This section
covers only how the client reads that vocabulary back off a response.

Every query-capable `GET` describes its own queryable vocabulary under
`meta.schema`: which `filter`, `fields`, `sort` and `include` keys the
endpoint accepts, plus the pagination cap, so a consumer never has to
inspect server source to build a query:

```typescript
const { meta } = await client.role.getMany();

console.log(meta.schema);
// {
//     name: 'role',
//     strict: false,
//     fields: { default: null, allowed: ['id', 'name', /* ... */] },
//     filters: { allowed: ['id', 'name', /* ... */] },
//     sorts: { allowed: ['id', 'name', /* ... */], default: null },
//     pagination: { maxLimit: 50 },
//     relations: { allowed: ['realm'], schemas: { realm: 'realm' } },
// }
```

Reading rules:

- the shape is **normalized**: every described parameter carries every
  constraint key: a **`null`** constraint was never declared (no explicit
  allow-list); an **empty array** is an explicit "nothing allowed".
- relation vocabulary is **referenced, not expanded**: `relations.schemas`
  names the schema governing each relation: dotted keys like
  `filter[client.id]` follow the `client` entity's own description, found
  on its own endpoints.
- single-record `GET`s carry the subset a record read processes
  (`fields` + `relations` only).
- description keys are the **plural** parameter names, which do not all
  match the URL parameter they describe: `filters` describes `?filter[…]`,
  `relations` describes `?include`, and `sorts` describes `?sort`. The
  `sorts` key was named `sort` before rapiq 2.1.0; the URL parameter is
  unchanged.
- the description is the **static upper bound**: actor-dependent
  authorization gates may still strip individual keys per request.

