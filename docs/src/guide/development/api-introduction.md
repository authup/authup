# API

The **Authup API** provides a powerful and flexible interface to integrate authentication and authorization capabilities into applications.  
This section of the Developer Guide offers an overview of the API's structure, its key workflows, and best practices for using it effectively.

## What you can do with it

Everything the admin console shows or changes goes through this API, so your own code can do the same.
Reads are more than a list and a record per entity:

| You want to | Use | Details |
| --- | --- | --- |
| Find rows by any indexed column, a relation or a custom attribute, with nested `and` / `or` | `filter` | [Query Language](./api-query-language#filter) |
| Get related records in the same response | `include` | [Query Language](./api-query-language#include) |
| Return only some columns, sorted and paged | `fields`, `sort`, `page` | [Query Language](./api-query-language#the-five-parameters) |
| Count rows per hour, day or month | `GET /<collection>/@stats` | [Statistics](./api-examples#get-statistics) |
| Ask which keys an entity accepts | `GET /<collection>/@schema` | [Discovering the vocabulary](./api-query-language#discovering-the-vocabulary) |
| Process every entity change, also after downtime | `GET /events/@feed` | [Entity Change Feed](./event-feed) |
| React to a change immediately | Redis pub/sub, socket.io | [Live Events](./live-events) |

The same query syntax works on every collection. For example, the active users of the research department, newest first, with their realm:

```shell
curl -G 'http://localhost:3000/users' \
  --data-urlencode 'filter[active]=true' \
  --data-urlencode 'filter[attributes.department]=research' \
  --data-urlencode 'include=realm' \
  --data-urlencode 'sort=-createdAt' \
  -H 'Authorization: Bearer ***'
```

Answers over HTTP are limited to what the caller may read, statistics and the change feed included.
The [API comparison](../../getting-started/comparison) shows how this differs from Keycloak, authentik and Zitadel.

## Swagger
The full API reference is available via the built-in Swagger documentation.  
Once the backend is running, the Swagger interface can be accessed at:
**http://<BACKEND_URL>/docs** (e.g. `http://localhost:3000/docs`)

The document behind it is served next to it, at
**http://<BACKEND_URL>/docs/openapi.json**, which is the copy to feed a code
generator: the Swagger page inlines it into HTML and answers every other path
under the mount with that same page.

## Status endpoint

`GET /.well-known/authup-configuration` answers anonymously with what a
client needs to find the rest of the deployment (`client.status.get()` in
`@authup/core-http-kit`):

```json
{
    "version": "1.0.0-beta.64",
    "date": "2026-09-07T12:00:00.000Z",
    "publicUrl": "https://auth.example.com",
    "features": {
        "registration": true,
        "passwordRecovery": true,
        "emailVerification": true,
        "accountConsole": true,
        "adminConsole": true
    },
    "endpoints": {
        "openidConfiguration": "https://auth.example.com/.well-known/openid-configuration",
        "authupConfiguration": "https://auth.example.com/.well-known/authup-configuration",
        "realms": "https://auth.example.com/realms",
        "docs": "https://auth.example.com/docs",
        "openapi": "https://auth.example.com/docs/openapi.json"
    },
    "consoles": {
        "admin": "https://auth.example.com/console/admin",
        "account": "https://auth.example.com/console/account",
        "auth": "https://auth.example.com/console/auth"
    }
}
```

- `publicUrl` is the address the `endpoints` derive from. The console URLs
  default to `<publicUrl>/console/<name>` and can be configured to another
  path on the same origin (`<name>Console.url`), so read them from
  `consoles` rather than deriving them.
- `endpoints.openidConfiguration` redirects to the master realm's OpenID
  provider metadata. Every realm's own document sits under `endpoints.realms`
  as `<realms>/<name>/.well-known/openid-configuration`, and the realm record
  read carries it too (see [OAuth2](./api-oauth2#discovery)).
- `endpoints.authupConfiguration` is the address of this document.
- `endpoints.docs` and `endpoints.openapi` are `null` while the swagger
  middleware is off (`core.middlewareSwagger`).
- `consoles.admin` and `consoles.account` are `null` while that console is
  disabled (`adminConsole.enabled` / `accountConsole.enabled`); `features`
  says the same in boolean form. `consoles.auth` is always present, because
  the hosted login pages are the issuance surface and cannot be turned off.
- `features` is unchanged from earlier releases.

`GET /` serves no document of its own. A browser navigating to it is
redirected to the landing page of the auth console, and every other client to
`/.well-known/authup-configuration`, so a client that follows redirects and
reads the document from `/` keeps working. From `v1.0.0`, `GET /` redirects
every client to the landing page; read the well-known path.

## What You'll Learn
This section is structured as follows:
- [OAuth2](./api-oauth2): A guide on how to implement OAuth2 flows for secure authentication and authorization.
- [Query Language](./api-query-language): The five query parameters every collection read accepts, their operators and their failure modes.
- [Query Reference](./api-query-reference): The queryable vocabulary of each entity, generated per release.
- [Entity Change Feed](./event-feed): A resumable list of every entity change, for services that must not miss one.
- [Live Events](./live-events): Entity changes pushed over Redis and socket.io.
- [Examples](./api-examples): Practical examples of interacting with the API (e.g. users, roles, permissions) resources.
- [Error Handling](./api-error-handling.md): Learn how to manage and interpret API errors to handle failures gracefully.
