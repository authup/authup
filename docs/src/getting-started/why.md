# Why?

A login alone gives your application a user and perhaps a list of roles.
Authup also decides **which records each user may see**. It does this for its own users, roles and sessions, and your services can use the same rules for their data.

## The problem

Login is the part you can buy. The part you keep writing yourself starts right after it:

- A project list must only contain the projects of the user's own tenant.
- Support may read every tenant, but only active projects.
- The page count and the total must match what the user may see.

A role in a token does not answer that, so the rules end up as `if` statements and `WHERE` clauses spread through every endpoint. Checking each row after loading it does not work either: filter 20 loaded rows down to 13, and both the page and the total are wrong.

## The solution

You define a rule once, as a permission with a tenant reach and an optional policy, and grant it to a role, a user or a client. Authup then applies it in three places.

### Lists of users, roles and sessions, from any language

Every main list of the Authup API contains only what the caller may see. To show the administrators of a tenant their users inside your own application, pass on their token:

```shell
curl -g -H "Authorization: Bearer $ACCESS_TOKEN" \
  "http://localhost:3000/users?page[limit]=20"
```

The permission becomes part of the database query, so pages and totals are right, and you write no filter yourself.

### One decision about your data, from any language

May this user edit this project? Send the user, the permission and the record, and Authup answers yes or no:

```shell
curl -H "Authorization: Bearer $SERVICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "subject": { "type": "user", "id": "'$USER_ID'" },
    "action": { "name": "project_update" },
    "resource": {
      "type": "project",
      "id": "42",
      "properties": { "realmId": "'$REALM_ID'", "status": "active" }
    },
    "context": { "realmMatch": "'$REALM_ID'" }
  }' \
  http://localhost:3000/access/v1/evaluation
```

```json
{ "decision": true }
```

The endpoint follows the [AuthZEN](https://openid.net/specs/authorization-api-1_0.html) standard. A service asking about its users needs the `permission_check` permission.

### Lists of your own data, in TypeScript

This is the filter Authup uses for its own lists, applied to your tables:

```typescript
import { scopeReadQuery } from '@authup/access';
import { Pagination, Query } from '@rapiq/core';
import { Adapter, pg } from '@rapiq/adapter-sql';

// `authorization` is the evaluator of the signed-in user
const scope = await scopeReadQuery(
    new Query({ pagination: new Pagination(20, 0) }),
    authorization,
    { names: ['project_read'] },
);

if (scope.post) {
    throw new Error('This policy cannot be expressed as a filter.');
}

const { where, params } = new Adapter({ ...pg, rootAlias: 'project' })
    .execute(scope.query);
```

For a user who may read the active projects of their own tenant, that yields:

```sql
(lower("project"."realmId") = lower($1) and lower("project"."status") = lower($2))
-- ['<tenant id>', 'active']
```

Use it for the rows and for the count. Change the policy in the admin console, and the list follows without a change to your code. [Authorize resources with the authorization catalog](/sdks/javascript/access/authorization) shows how to build the evaluator from a token, and the [demo](https://github.com/authup/demo) is a small app that does all of it.

## How is it different?

Keycloak, authentik and Zitadel all handle login well, and each has its own way to manage permissions. The difference is what your application gets back. Usually that is a list of roles or entitlements, or a decision about a single resource. Authup can also give a TypeScript service a filter for its own database query: the same one Authup uses for its own lists.

## Good to know

- **Authup is in beta.** Releases can contain breaking changes, which the [upgrade guide](/guide/deployment/upgrading) lists.
- **Filtering your own lists needs JavaScript or TypeScript.** Services in other languages get login, the filtered lists of the Authup API and single decisions.
- **Not every policy becomes a filter.** A policy that cannot be expressed as one is reported as `post`, never silently skipped. The rows are then checked one by one, and a total can be too high.

## Try it

The [demo](https://github.com/authup/demo) starts Authup together with Kontor, a small sales app. Sign in as Alice, add a rule in the admin console, and watch her list of deals shrink from 13 to 4. You need [Docker](https://docs.docker.com/get-docker/):

```shell
git clone https://github.com/authup/demo.git
cd demo
docker compose up --wait
```

To start Authup alone, you need only [Node.js](https://nodejs.org/en/) 26 or newer:

```shell
npx authup@latest start
```

This runs the API, the login pages and the consoles with SQLite, without further setup. The [deployment guide](/guide/deployment/) covers production.
