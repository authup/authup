# Upgrading

This page collects **action-required** notes for upgrading an existing deployment.
Entries are grouped by release, newest first. Routine changes (features, fixes) live in the
[changelog](https://github.com/authup/authup/blob/master/CHANGELOG.md); anything listed here
either requires operator action or deliberately changes behavior.

## Next release (after v1.0.0-beta.83)

### `@authup/access` keeps the definitions apart from the grants

**Breaking** for code that stores authorization data with `@authup/access`.
The snapshot, one value holding the permission definitions and the grants of
an identity, is gone. Definitions belong to the app and are resolved once;
grants belong to an identity and are passed per request.

| Removed | Use instead |
|---|---|
| `buildAuthorizationSnapshot({ catalog, grants })` | `buildAuthorizationDefinitions(catalog)` and `buildAuthorizationGrants({ catalog, grants })` |
| `createAuthorizationSnapshotEvaluator({ snapshot, identity })` | `createAuthorizationEvaluatorFactory({ definitions })`, once, then `factory.create({ ...identity, grants })` per request |
| `AuthorizationSnapshot`, `AuthorizationSnapshotInput`, `AuthorizationSnapshotEvaluatorInput`, `AuthorizationSnapshotValidator` | your own type for the stored pair; both lists are `Grant[]` |
| `buildAuthorizationSnapshotGrant` | no direct replacement. `buildAuthorizationGrants` answers the grants to store. `normalizeGrant` answers the form grants are compared in: it takes no validators and rewrites the policies into a list of restrictions |
| `AuthorizationCatalogView`, `view.buildSnapshot`, `view.createEvaluator` | `withCatalog((catalog, options) => ...)` hands over the catalog and the options for `createAuthorizationEvaluator` and the two builders |

A stored snapshot needs no conversion: its `definitions` and `grants` are the
two lists. `createAuthorizationEvaluator` and
`AuthorizationCatalogCache.createEvaluator` take what they took before.

**Action required:** replace the removed calls. See
[Keep the definitions apart from the grants](/sdks/javascript/access/authorization#keep-the-definitions-apart-from-the-grants).

### Role and permission assignments are readable with any of their permissions

Reading the assignments of `user-roles`, `client-roles`, `user-permissions`,
`role-permissions` and `client-permissions` accepted a different set of
permissions each, and `client_permission_read` did not open the client
permissions at all. Each now accepts any one of its own `*_read`, `*_create`,
`*_update` and `*_delete`. The realm reach and the policies of the grant apply
as before.

**Action required:** none for most deployments. Someone holding only one of the
permissions that was not accepted before, such as `user_role_delete` or
`role_permission_create`, can now read those assignments within the reach of
that grant. Remove or narrow the grant where this is not intended.

### `usePermissionCheck` denies a realm passed as `undefined`

**Breaking** for applications built on `@authup/client-web-kit`. A check such as
`usePermissionCheck(() => ({ name, realm: record.value?.realmId }))` skipped the
realm while `realm` was `undefined`, so an action could be shown that the server
refuses. It now denies until the realm is known. A check without a `realm` key
and `realm: null` (a record without a realm) behave as before.

**Action required:** leave the `realm` key out where no record is meant.

### The time bucket of a statistic is optional

`GET /<collection>/@stats` also groups without `bucket(createdAt,...)` and then
counts the rows as they are now. Requests with a bucket are answered as before.

**Action required:** TypeScript code reading `EntityStatsRow.createdAt` or
`EntityStatsMeta.from`, `to` and `bucket` of `@authup/core-http-kit` must handle
`undefined`, since these are optional now.

## v1.0.0-beta.83 (was: next release after v1.0.0-beta.82)

### The password grant respects a client's access policy

**Breaking.** `POST /token` with `grant_type=password` and a `client_id` now
evaluates the access policy of that client (`accessPolicyId`), as the
authorization code, device and token exchange grants do. A user the policy
excludes is answered `400` with `invalid_grant`.

A request without a client, a client without an access policy, and refresh
tokens issued earlier behave as before.

**Action required:** check each client that carries an access policy and signs
users in with their password. Extend the policy to the users who should keep
access. To end the access of a user admitted before, revoke the user's session.

### An `attributeNames` policy decides the fields of a list, not its records

**Breaking.** A list read whose permission carries an `attributeNames` policy
answered a record only when the policy allowed every field of it, and
`meta.total` counted the records it left out. The policy now decides field by
field:

- A field the policy withholds is left out of each record. The record itself
  is answered, also by a read without `fields`.
- A field another permission of the caller allows is shown on the records that
  permission reaches.
- A `filter` or `sort` key the policy withholds selects no record through that
  permission. Before, it was not judged at all.
- `page[limit]`, `page[offset]` and `meta.total` are exact.
- A column that stores a document (an event's `data`, an identity provider's
  `tls`) is one field. A policy withholds it by the name of the column, no
  longer by a key inside the document (`data.changed`).

The same holds for a single record: a withheld field is left out of it, where
the read was refused with a `403` before. Reads of a junction record (a
user's role, a role's permission, ...), of a user or role attribute, of a
session token and of a client certificate identity still refuse.

Still decided per record, by the names the record would show: a read of the whole
`attributes` map, a withheld field of an included
relation, lists of policies, session tokens and consents, and of user and role
attributes. A statistic (`@stats`) is not decided per record: for such a caller
it counts the caller's own records alone, as before.

**Action required:** a client that relied on a record being left out, or on a
`403`, to learn that it may not read a field must check for the field instead.
An allowlist policy must name every key its callers filter or sort by. An
application that calls `scopeQuery` or `readScoped` of `@authup/access` keeps
the per record check unless it passes the `schema` of its rows.

### An `attributeNames` policy judges the fields an update changes

**Breaking.** An update was judged by every field of the record, the unchanged ones included. A
policy that withholds a field (`email` on `user_update`) refused every update of a record carrying
it, and an allowlist had to name the whole record. The policy now judges the fields the update
changes, derived ones included (a folder's `path` next to its `name`): withholding `email` refuses
a change of the address and allows any other change, and the allowlist `['displayName']` allows a
change of the display name alone. A foreign key is named by its own name (`pathId`). A changed
document is still named by the path of what differs, as on a create: to withhold it from a write,
list `tls.key`, not `tls`. A setting stored next to a user or realm (`locale`) counts as changed
whenever it is sent.

Deleting a user no longer fails because the policy on `user_delete` withholds `email`. A delete is
otherwise judged by the whole record, as before.

**Action required:** check each update permission carrying an `attributeNames` policy. If you used
one to keep a record from being updated at all, bind an `attributes` or `realmMatch` policy instead:
the update now passes when the changed fields are allowed.

### An inverted composite over an `attributeNames` policy judges each name

**Breaking.** An inverted `composite` policy with an `attributeNames` policy below it passed
as soon as one requested name was allowed, and then showed every field of the record, the
withheld ones included. A list under the same policy showed no record. Each name is now
judged on its own: such a policy over the allowlist `['id']` withholds `id` and allows every other field, in a
list and in a single record. An update that carries a withheld field next to an allowed one
is refused.

A create, an update or a single read is also accepted when each of its fields is allowed on
its own, by a different policy or grant. Before, one of them had to allow all fields.

**Action required:** none, unless you use such a policy, or split the fields a caller may
write over several policies or grants to keep them out of one request. If you use one, check
that its list may show the records it now returns, with their allowed fields, and that
nothing relied on the withheld field being shown or accepted. A check with an empty list of
names now passes such a policy, where it was refused.

### The `tls` setting of an LDAP identity provider accepts a fixed set of keys

`tls` takes `rejectUnauthorized`, `servername`, `ca`, `cert`, `key`,
`passphrase`, `minVersion`, `maxVersion` (`TLSv1.2` or `TLSv1.3`) and
`ciphers`. A write carrying any other key or value type answers `400`.

- A provider stored with another key keeps its value, and every login through
  it fails like a wrong password until the provider is saved with a valid
  `tls` (or with `tls: null`). The server log names the provider.
- `timeout` is in milliseconds (rounded up to a whole number) and now applies
  to the connection and to the first reply to a request. Unset or `0` means
  3000.

See [Identity Providers](../user/identity-providers.md#ldap-connection-settings).

### A token without the `global` scope no longer manages its own account

**Breaking.** A token whose scope lacks `global` already held none of its
subject's permissions. It now also loses the access a subject has to its own
account without a permission, and is answered `403` like any caller without the
permission:

- reading or revoking its own sessions and session tokens
  (`/sessions`, `/session-tokens`, `GET` and `DELETE /sessions/@me` included),
- reading or deleting its own consents and linked external accounts,
- reading its own events,
- reading, enrolling, confirming or deleting its own authenticators,
- linking an external identity (`POST /identity-providers/:id/link-request` and
  `link-confirm`).

Unchanged: reading its own user or client record (`GET /users/@me`,
`GET /clients/@me`), `GET /userinfo`, `POST /token/introspect`,
`POST /token/revoke` and `GET /sessions/@me/introspect` keep answering such a
token. A token carrying `global` and the console session behave as before.

An application that manages these for the user must request the `global` scope.
An application that only signs users in (`openid`, `profile`, `email`, ...) reads
the profile from `GET /userinfo` or the id token.

A refresh keeps the scope of the session it belongs to, so changing the scopes
an application requests does not change sessions that already exist: the user
has to authorize the application again with `global`.

### The consent and device pages list every granted scope

A request naming `global` is granted the scopes it asks for, also those the
application is not bound to. The consent page now lists them too, and
`GET /authorize/info` and the device lookup carry the built-in row of each
under `scopes`.

A granted name that no scope row exists for (a name the server does not know)
has no entry under `scopes`. A consumer that lists what is granted reads the
names from the granted scope string and uses `scopes` for their descriptions,
as the consent page does.

### A password changed through provisioning ends that user's sessions

A start that writes a new password for an existing user, from a provisioning
file under `merge` or `replace` or through `userAdminPasswordReset`, now ends
every session of that user, as a change through the API does. A declared
plaintext password the stored hash already stands for is not a change, so
leaving `userAdminPasswordReset` on signs nobody out. A password declared as a
bcrypt hash cannot be compared with another hash of the same password: unless
it equals the stored hash it counts as a change. A password-reset code mailed
before the change stops working.

`userAdminPassword` is read like a provisioned password: a value that is a
bcrypt hash is stored as it is instead of being hashed again.

### A session revocation that fails half way is finished later

**Migration.** The new table `auth_session_revocations` holds a row while the sessions of a
user or client are being ended after a new password, a deactivation or a first
authenticator. The OAuth2 cleaner retries what is left once a minute.

**Action required:** when the sweeps run in a [worker](./worker.md) of their own, give it the
same `PUBLIC_URL` and `SECRETS_ENCRYPTION_KEY` as the API. It signs the back-channel logout
tokens of a retried revocation.

### Realtime events follow the commit

The entity events on Redis and the socket are published once the write is committed, and not
at all when it is rolled back. A consumer that reads the entity on a message sees the new state.

### A grant policy on users and roles also decides their custom attributes

A policy on a `user_read`, `user_update`, `role_read`, `role_update` or
`role_delete` grant is written against the user or role. `/user-attributes`
and `/role-attributes` evaluated it against the attribute row instead, so a
condition on `name` read the name of the attribute, and one on a column only
the user or role has read nothing. They now present the user or role, with the
attribute under `attributes`.

A policy written against the attribute row has to be rewritten:

- a condition on the attribute's `name` becomes an attribute-names policy
  listing `attributes.<name>`. A pattern over names has no counterpart: list
  the names,
- a condition on its `value` becomes one on `attributes.<name>`,
- a condition on `userId` or `roleId` becomes one on `id`,
- an attribute-names policy names the attribute as `attributes.<name>`, for a
  read and for a write. A list is also judged by the keys it filters and sorts
  by, as they are written in the query (for example `name`, `userId` or `roleId`).

As on `/users`, a write is judged with the `email` of the user, and a read
without it.

A grant without a policy behaves as before.

### `realm_admin` no longer receives permissions created through the API

A start granted the built-in `realm_admin` role every global permission in the
database. It now grants the built-in permissions and the global permissions a
provisioning file declares. A global permission created through the API is
bound to `realm_admin` only by a role-permission its creator writes.

- Bindings that exist are kept. Remove one with `DELETE /role-permissions/:id`,
  or list the permission under `globalPermissionsExcluded` of `realm_admin` in a
  provisioning file.
- `globalPermissionsExcluded` and `globalPermissionsRealmScopeOverrides` are now
  applied to existing bindings of a role whose relations provisioning applies:
  an excluded permission is unbound and an overridden reach is rewritten on
  every start. For `realm_admin` this includes the built-in lists, so a reach
  changed by hand on one of its create, update or delete permissions returns to
  `own`.

See [Provisioning](./provisioning.md#limiting-what-realm_admin-receives).

### `globalPermissionsExclude` is renamed to `globalPermissionsExcluded`

The role relation of a provisioning file that keeps permissions out of a `'*'`
wildcard is now `globalPermissionsExcluded`. A file that still uses the old key
is refused at start with a message naming the new one. It also refuses `'*'` as
an entry: an exclusion names permissions.

### The repository contract and the attribute helpers come from `repoly`

`@authup/server-kit` no longer exports `IEntityRepository`, `EntityRepositoryFindManyResult`,
`EntityRepositoryPaginationMeta` and `EntityRepositoryLookupOptions`, `@authup/core-kit` no longer
exports the attribute helpers (`AttributeKind`, `AttributeValueType`, `encodeAttributeValue`,
`isAttributeKeyValid` and their siblings), and `@authup/server-test-kit` no longer exports
`FakeEntityRepository`. All of them have a counterpart in `repoly`, the last one is
`MemoryEntityRepository` of `@repoly/memory`.

The contract differs in a few points: `validateJoinColumns` is `validateRelations`, a lookup by name
takes `{ scope: { realmId } }` instead of `{ realmKey }`, and `insert`, `saveMany`,
`removeMany`, `checkUniqueness` and `transaction` belong to it. `ATTRIBUTE_CUSTOM_KEYS_MAX` is `ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT`. The
database schema and the HTTP API do not change.

**Action required:** only if your code imports one of these: import it from `repoly` or
`@repoly/memory` instead.

### A blank `USER_ADMIN_PASSWORD`, `CLIENT_SYSTEM_SECRET` or `SECRETS_ENCRYPTION_KEY` refuses the start

Set but blank (`USER_ADMIN_PASSWORD=`), either variable counted as not set, and the process started
on the default `start123` without a word. It now refuses to start and names the variable. The same
holds for `authup config validate`. A variable that is absent keeps the default as before.

Both variables, and `SECRETS_ENCRYPTION_KEY`, `REDIS` and `SMTP`, can also be read from a mounted
secret through a `_FILE` variable, see
[Configuration](./configuration-server-core.md). A blank `USER_ADMIN_PASSWORD_FILE`,
`CLIENT_SYSTEM_SECRET_FILE` or `SECRETS_ENCRYPTION_KEY_FILE` refuses the start too.

A blank `SECRETS_ENCRYPTION_KEY` was accepted as "no key", so stored secrets were left without
encryption. It refuses the start as well.

**Action required:** only if your deployment passes one of these variables with an empty value
(an unset compose substitution, an empty key of a Kubernetes secret). Give it a value or remove the
variable.

### An `smtp://` connection string on port 465 uses TLS from the start

`smtp://host:465` connected in plain text and relied on STARTTLS. Port 465 now means TLS from the
start.

**Action required:** only if your relay expects plain text on port 465. Add `?secure=false` to the
connection string.

### One error for every unreadable environment variable

A malformed environment variable stopped the read at the first one. Every variable that cannot be
read is now reported in one error, on start and in `authup config validate`, which lists them next
to the values the file gets wrong. An invalid value handed to a console service is reported with
its variable name and document path (`ADMIN_CONSOLE_PORT / "adminConsole.port": is invalid`).

**Action required:** only if your code catches the error of `resolveConfig` of a console service
package: it is confinity's `ConfigError` (with `issues`) where it was a `ValidupError`.

### Only a refused refresh ends a session of `@authup/client-web-kit`

A refresh answered with a 403, a 404, or a 400 that carries no OAuth error code ended the session, in
every tab. A WAF or an ingress without a route answers that way while the session is still valid. Now
only a 401, or a 400 with `invalid_grant`, `invalid_client` or `unauthorized_client`, ends it. Any
other answer keeps the tokens, and `resolve()` rejects with it. The authentication hook of
`@authup/core-http-kit` keeps its header in the same cases. `isClientErrorEndingSession` of
`@authup/core-http-kit` tells the two apart.

**Action required:** only if your own code calls `store.logout()` when `resolve()` rejects. Check the
failure with `isClientErrorEndingSession` instead of `isClientErrorDueOutage`. The routing of
`@authup/client-web-nuxt` does this already.

### A record check names the client owning the record `client`

The record a check of `@authup/access` is evaluated against (`evaluateRecord`,
`evaluateRecordOneOf`, `reachesRecord`, `reachesRecordOneOf`, each target of
`evaluateRecordUpdate`) takes the client owning the record as `client` instead of `owner`. The
resolver of `AbstractEntityService.evaluateUpdate` in `@authup/server-kit` is renamed the same
way. The meaning is unchanged: `null` is a record no client owns, and an absent key leaves
`clientMatch` unset. `realmId` and `clientId`, which name the owner of the permission definition,
do not change.

**Action required:** only if your code passes `owner` to one of these: pass `client`. An object
built with a conditional spread is not reported by the compiler, so search for it.

### A replica of v1.0.0-beta.82 cannot refresh a token of this release

The refresh token no longer carries the realm name. A replica still running v1.0.0-beta.82
that refreshes such a token issues tokens whose issuer lacks the realm, and other services refuse
them. The same happens after a rollback.

**Action required:** replace all replicas at once instead of rolling them. After a rollback to
v1.0.0-beta.82, users and applications holding a refresh token of this release have to sign in again.

## v1.0.0-beta.82

### `GET /userinfo` answers a deprecated `id` again

For a transition period the answer also carries the user id as `id` (the same value as `sub`), for
every scope, so a client that reads only `id` keeps signing in. `id` is deprecated and will be
removed in a later release: switch to `sub`.

## v1.0.0-beta.81 (was: next release after v1.0.0-beta.80)

### `@authup/access` exports fewer names

`@authup/access` keeps what a policy or permission check needs and drops what belonged to the
server or was internal.

**Action required:** for code that imports one of these from `@authup/access`:

| Name | Now |
|---|---|
| `SystemPolicyName` | import it from `@authup/core-kit` |
| `PolicyTypeDescription` | import it from `@authup/core-http-kit` |
| `POLICY_OPTION_NAMES`, `PolicyOptionName` | removed (server internal) |
| `definePolicyData(input)` | `new PolicyData(input)` |
| `definePolicyWithType(type, options)` | removed: write the policy as an object, `{ type, ...options }` |
| `defineAttributesPolicy(options)` | removed: `{ type: BuiltInPolicyType.ATTRIBUTES, ...options }` |
| `definePolicyType` | renamed to `definePolicy` |
| `PolicyTypeDefinition`, `PolicyTypeDefinitionInput`, `isPolicyTypeDefinition` | renamed to `PolicyDefinition`, `PolicyDefinitionInput`, `isPolicyDefinition` |
| `PolicyDefaultTypes`, `buildPolicyTypeRegistries`, `PolicyTypeRegistries` | renamed to `PolicyDefaultDefinitions`, `buildPolicyRegistries`, `PolicyRegistries` |
| `createRemotePolicyType`, `RemotePolicyTypeOptions` | renamed to `createRemotePolicy`, `RemotePolicyOptions` |
| `BasePolicy<T>` | `BasePolicy`, without a type parameter: the two properties every policy has. A policy of any type, with its settings, is an `AnyPolicy` |
| `PolicyWithType<V, T>` | removed: `V & { type: T }` |
| `IdentityPermissionBindingPolicyEvaluator` | renamed to `PermissionBindingPolicyEvaluator` |
| `PermissionPolicyBinding` | renamed to `Grant` |
| `PermissionPolicyBindingAggregated` | renamed to `GrantAggregate` |
| `aggregatePermissionPolicyBindings` | renamed to `aggregateGrants` |
| `isPermissionPolicyBinding`, `isPermissionPolicyBindingEqual` | renamed to `isGrant`, `isGrantEqual` |
| `scopeReadQuery`, `narrowReadScope` | renamed to `scopeQuery`, `narrowScopedQuery` |
| `ReadScope`, `ReadScopeOptions` | renamed to `ScopedQuery`, `ScopeQueryOptions` |
| the `parseAuthorization*` functions, the `authorization*Schema` zod schemas, the input validators, `containsWithheldPolicy`, `containsBindingCheck` | removed (internal) |
| the `REMOTE_POLICY_*` constants other than `REMOTE_POLICY_TYPE`, and `AUTHZEN_DECISION_POINT_*` | removed (internal defaults) |

`AuthorizationSnapshotValidator` stays exported for a document that stores a snapshot.

### `grantDominates` and `isSameGrant` no longer know the fields of a stored policy

To tell whether two policies are the same, `grantDominates` and `isSameGrant` of `@authup/access`
left out a fixed list of the server's policy fields (`name`, `description`, `realmId`, `createdAt`,
...). They now leave out only a policy's `id`, plus the properties the caller names:

```typescript
grantDominates(parent, child, { ignore: ['name', 'description', 'createdAt', 'updatedAt'] });
```

**Action required:** only for code that calls one of the two with policies carrying such fields,
for example records read from the API. Name the fields that do not affect evaluation, or two
policies with identical settings count as different. That can only refuse, never permit. The
authup server passes its own list.

### `invert` takes effect on custom policy types

A policy type defined with `definePolicy` (`definePolicyType` until this release) had to apply
`invert` in its own evaluator. One that did not, as in the guide's example, accepted and stored
`invert` and then ignored it. `definePolicy` now applies it to the evaluator's outcome and hands the
evaluator the policy without it. An evaluator registered by hand, without `definePolicy`, is not
wrapped: a resource server that registers one must apply `invert` itself, or it decides differently
from the server.

**Action required:** check stored policies of a custom type that have `invert` set. If the type's
evaluator ignored it, those policies now decide the opposite of what they did. An evaluator that
already applied `invert` itself keeps working unchanged.

### The default `permissionBinding` evaluator checks the identity's grants

`PolicyDefaultEvaluators` held a `permissionBinding` evaluator that passed every check. It now
holds the one the server uses: it reads the grants from the identity in the policy data
(`identity.grants`) and cannot be evaluated without them, which denies.

**Action required:** only for code that builds its own `PolicyEngine` or `PermissionEvaluator` from
`PolicyDefaultEvaluators` and evaluates `permissionBinding` policies without putting the identity and
its grants into the policy data. The authup server, `createAuthorizationEvaluator` and
`@authup/client-web-kit` already used this evaluator or carry no such policy.

### `GET /` redirects every client to the landing page

`GET /` no longer looks at the `Accept` header: every request is redirected (`302`) to the auth
console's landing page. The transitional redirect to the status document is gone.

**Action required:** a client that still reads the status document from `/` has to read
`GET /.well-known/authup-configuration`. That covers `client.status.get()` of `@authup/core-http-kit`
up to `v1.0.0-beta.77`, and scripts of your own. Point a health probe that requests `/` at `/readyz`:
on a server that runs without the consoles (`authup start core`), that process does not serve the landing
page, so a probe following the redirect can fail.

### PKCE accepts `S256` only

`/authorize` refuses `code_challenge_method=plain`, and a `code_challenge` sent without a method,
which means `plain` (RFC 7636). Discovery lists the supported methods as
`code_challenge_methods_supported`. `OAuth2AuthorizationCodeChallengeMethod.PLAIN` is removed from
`@authup/specs`.

**Action required:** for a client that sends a `code_challenge` without
`code_challenge_method=S256`, and for code that references the removed `PLAIN` member. The authup consoles, `@authup/client-web-kit` and confidential clients
that use no PKCE are unaffected.

### `GET /userinfo` answers OpenID Connect claims

`GET /userinfo` answered the user record under its own field names and without the required `sub`,
so a standards-compliant client discarded it. It now answers the standard claims (`sub`, `name`,
`given_name`, `family_name`, `email`, `email_verified`, ...), limited to the scopes of the token (see
the next section). `POST /userinfo` answers the same. `fields` and `include` are ignored.
A client's own token is refused with `403`.

**Action required:** for code that reads record fields from `/userinfo`. Read `sub` instead of `id` and
the claim names instead of `firstName`, `lastName` or `emailVerified`, or request the record from
`GET /users/@me` (with `fields=+email` for the address). Upgrade a separately deployed account
console together with server-core.

### An application receives only the claims of its scopes

The ID token and `/userinfo` follow the granted scopes. Until now every ID token carried the name and
the email address, whatever the application asked for.

| Scope | Claims |
|---|---|
| `openid` | `sub` only, plus the technical claims of the ID token |
| `profile` | the name claims, `locale`, `color_mode`, `updated_at` |
| `email` | `email`, `email_verified` |
| `roles` | `roles`: the names of the user's roles (the scope existed but answered nothing) |
| `global` | the claims of `profile` and `email` |

- **The built-in scope `identity` is now `profile`**, its OpenID Connect name. A migration renames it, so
  a client bound to it stays bound. If a global `profile` scope already exists, the bindings move to it.
  A user who approved `identity` is asked once more. An sqlite database is not migrated: bind `profile` to its clients by hand.
  A refresh token issued with `identity` and without `global` before the upgrade yields no profile
  claims until the user signs in again.
- **The narrowing covers the ID token and `/userinfo`.** `POST /token/introspect` still reports every
  identity claim of the token's subject to a caller allowed to introspect it, whatever the scope.
- **A scope the client does not have is left out** instead of failing the login, and the token response
  names the granted `scope`. A request is still refused when nothing remains, or when it asks for
  `openid` and the client does not have it. One that contains `global` is granted as it is. The device authorization endpoint follows the same rule.

**Action required:** for an application that requests `openid` alone and reads a name or an email
address: assign it the `profile` or `email` scope and request it. An application that requests `identity`
has to request `profile`. A provisioning file that lists `identity` under `globalScopes` is refused at
startup: write `profile`. Applications that request `global` see no change.

### The OAuth2 endpoints follow OpenID Connect more closely

- **`request` and `request_uri` are refused** with `request_not_supported` / `request_uri_not_supported`.
  They were ignored.
- **A login code used twice revokes its tokens.** The second attempt was refused before too, but the tokens
  of the first one stayed valid. The user's session is not affected.
- **A form `POST /authorize` renders the login page** and no longer confirms a request. Only a JSON body does.
- `/token` answers `Cache-Control: no-store`.
- Discovery lists `scopes_supported` and `claims_supported`, and its ID token algorithms no longer name
  `none` and the `HS*` algorithms, which authup never signed an ID token with.

**Action required:** for a script that confirms an authorization request with a form body: send JSON.

### The built-in policies have snake_case names

| Old name | New name |
|---|---|
| `system.permission-binding` | `system.permission_binding` |
| `system.client-owned` | `system.client_owned` |
| `system.client-names-self-manage` | `system.client_names_self_manage` |
| `system.user-names-self-manage` | `system.user_names_self_manage` |

A migration renames the existing policies, so every permission and grant keeps its policy.
`system.default` and `system.identity` are unchanged. A global policy of your own that already
carries one of the new names is renamed to `<name>_replaced` and keeps its permissions and grants.

An sqlite database is not migrated. There the next start creates the policies under their new names
and binds them, and the old ones stay bound as ordinary policies. Both apply, so nothing opens.
Delete the old ones once nothing refers to them: a permission, a grant or a client's access policy.

The unused constant `SystemPolicyName.REALM_MATCH` is `system.realm_match` as well. authup creates no
such policy; a provisioning file that declares `system.realm-match` keeps working under that name.

**Action required:** only for a provisioning file that names one of the old names, for example to
override `system.user-names-self-manage` as described under v1.0.0-beta.79. Use the new name. authup
refuses to start on an old one and names the file and the entry.

### A folder without a realm is global

[Folders](../user/paths.md) can be global, and roles, permissions and policies can be filed under a
folder like users and clients. A folder still grants nothing and restricts nothing.

**Requests.** The folder routes follow the rule of the other entities that can be global:

- `POST /paths` without a `realmId`, or with `realmId: null`, creates a **global** folder. It landed in
  the realm of the caller before; this entry replaces what the notes of earlier releases say about it.
  A `realm_admin` may not create global folders, so this request answers `403` for it.
- `POST /paths` with the `parentId` of a realm's folder and no `realmId` answers `400`: the new folder
  would be global and its parent is not.
- A full path as the key on `/paths/:id` addresses the **global** folder of that path, for the read,
  the update and the delete. It searched the folders of every realm before. Without such a global
  folder the request answers `404`.

A list of folders may contain global ones.

**Grants.** A custom grant on `path_create`, `path_update` or `path_delete` at reach `ownOrNull` or
`any` now also covers global folders, and deleting a global folder unfiles rows in every realm. The
built-in `realm_admin` holds these permissions at `own` and is unaffected.

**Types.** In `@authup/core-kit`, `realmId` is nullable on `Path`, and `Role`, `Permission` and `Policy`
carry the required properties `pathId` and `path`. Code that builds these objects itself must set them.

**Action required:** send the realm's id as `realmId`, or use `/realms/:realmId/paths`, to create a
folder in a realm. Address a realm's folder by its id or as `/realms/:realmId/paths/<full path>`, with
the path percent-encoded. `POST /realms/:realmId/paths` is unchanged. Lower a custom grant to `own`
if its holder must write only the folders of its own realm.

### Name allowlists on roles, permissions and policies must list the folder

Role, permission and policy records carry the new fields `pathId` and `path`. An `attributeNames`
policy that is an allowlist (not inverted) refuses a record with a field it does not name. Bound to a
grant to read, update or delete one of these entities, such a policy without the two names now
refuses the request with `403`, and lists leave the rows out.

**Action required:** add `pathId` and `path` to the `names` of such a policy. `path` is needed even when
a request does not include the folder. A list read with `include=path` is judged on the folder's own fields
(`path.id`, `path.name` and so on), so list those too if you use it. The admin console always reads
these lists with `include=path`: without the folder's own fields, its users do not see the filed rows
under such a policy. Inverted policies are unaffected.

### The folder migration cannot be reverted while global folders exist

Migration `1797510475074-ClientCertificatesGlobalFoldersAndRenames` makes `auth_paths.realm_id` nullable and adds a nullable
`path_id` to `auth_roles`, `auth_permissions` and `auth_policies`. Existing folders keep their realm
and existing rows come up unfiled.

Reverting it refuses before it changes anything while a global folder exists. Delete the global
folders first. The revert also drops the folder of every role, permission and policy.

### The password of a provisioned user is hashed

A plaintext `password` of a user in a [provisioning file](./provisioning.md#user) is now hashed before it
is stored. It was stored as written, so the user could not log in.

**Action required:** only if you declared such a user. Set a new password for it, in the admin console or
through the API: an entry without a strategy does not update an existing user.

### `buildAuthorizeURL` sends no `prompt` by default

`buildAuthorizeURL` of `@authup/client-web-kit` sent `prompt=select_account` unless it was given a
`prompt`. It now sends the parameter only when given one.

**Action required:** only if your application relies on the account chooser for a lingering session.
Pass `prompt: 'select_account'`.

### An outage no longer ends a session of `@authup/client-web-kit`

A refresh or an introspection that got no answer, or a 408, 429 or 5xx, ended the session: the store
deleted the tokens and sent the refresh token to `/token/revoke`. The tokens now stay, and `resolve()`
rejects with the failure. Only a refusal (a 400 or 401) ends a session.

Two more things changed with it:

- A tab whose refresh token cookie is gone (a logout in another tab) ends its session, on the next
  `resolve()`, refresh, or when the page gets the focus, and emits `SESSION_EXPIRED`.
- A login over an existing session replaces it in one step. The store events no longer carry the cleared
  values in between, and a login that fails leaves the old session in place.

**Action required:** only if your own code calls `store.logout()` when `resolve()` rejects. Skip the
logout for an outage, or it revokes a session that is still good:

```typescript
import { isClientErrorDueOutage } from '@authup/core-http-kit';

try {
    await store.resolve();
} catch (e) {
    if (!isClientErrorDueOutage(e)) {
        await store.logout();
    }
}
```

The release after v1.0.0-beta.82 adds `isClientErrorEndingSession`, which replaces this check: log out only
when it answers `true`.

The routing of `@authup/client-web-nuxt` does this already.

### The client of `@authup/client-web-kit` times out after 30 seconds

The client the kit builds from `baseURL` had no timeout: a request the API never answered stayed
pending. It now rejects as a timeout after 30 seconds, which the store treats like any outage (the
session stays). A client you pass as `httpClient` is not affected. `@authup/client-web-nuxt` applies
the same timeout, to its server-side client too.

**Action required:** only if a request of yours through the kit's client takes longer, a large
export for example. Pass `timeout` in milliseconds to `install`, or `0` for none (in Nuxt, the
`timeout` module option).

### `@authup/client-web-kit` keeps the id token and the last known user in `localStorage`

The kit wrote the id token as the `id_token` cookie, which no server render reads. It now keeps it in
`localStorage` (`authup.id_token`, with `cookiePrefix` in front), next to the last known user
(`authup.user`). An existing `id_token` cookie is not read any more: until the next login the store
holds no id token, so a logout shows the confirmation page of the end session endpoint once. The
access token, its expire date, the refresh token and `realm_management` stay cookies.

The new `ssr: false` option moves those to `localStorage` as well, for an application no server
renders: the kit then reads and writes no cookie (a browser without a usable `localStorage` falls
back to cookies). `@authup/client-web-nuxt` has an `ssr`
option for it and otherwise reads it off the response. See [Session](../../sdks/javascript/client-web-kit/session.md#where-the-session-is-stored).

**Action required:** only if your own code reads the `id_token` cookie, for example to build an
`id_token_hint`. Read `store.idToken` instead. It is empty during a server render.

### `@authup/server-config-kit` is replaced by `confinity`

The package is no longer published; its mechanism lives in [`confinity`](https://github.com/tada5hi/confinity)
(v3), which `@authup/server-config` and every service now use. The keys of `authup.yml`, their
environment variables and their precedence are unchanged.

`authup config schema` and the published `config.json` are JSON Schema draft 2020-12 and describe
the document as written (input), not as resolved.

**Action required:** only for code that imports `@authup/server-config-kit`: import the same
functions from `confinity`.

## v1.0.0-beta.80 (was: next release after v1.0.0-beta.79)

### A `remote` policy no longer sends withheld record fields

The `properties` of a `remote` (AuthZEN) policy may not name a credential field or a field authup
withholds from its own reads, such as `password`, `secret`, `clientSecret` or `email`. Writing such
a policy answers `400`. A stored or provisioned policy that names one denies until the field is removed.
The other data keys of an evaluation still travel as `context`: a caller of a check route must put no secret there.

### `buildActor` rejects with an upstream error when the catalog cannot be read

An actor of `@authup/server-adapter-web` passed a failed read of `GET /authorization` through as the
HTTP client's own error, with authup's status and the address asked in its message. It now rejects
with `UpstreamError` (502) or `UpstreamTimeoutError` (504), the original failure as `cause`. An
error handler matching the client error must match these instead.

## v1.0.0-beta.79 (was: next release after v1.0.0-beta.78)

### Users can no longer write their own custom attributes

A user without `user_update` can no longer create, update or delete their own custom attributes,
neither through `/user-attributes` nor with `attributes` on a self-edit (`POST /users/@me`). Any
`attributes` key on a self-edit is refused with `403`, even an empty or unchanged one, so a client
that echoes the whole record back must drop it. Attributes a user wrote earlier stay, and only an
administrator can remove them now.

To allow it again, override the built-in policy `system.user-names-self-manage` in a provisioning
file. The admin API refuses edits to built-in policies, and boot provisioning reasserts the default
on every start, so a file is the only lasting route. List the denied field names without
`attributes`:

```yaml
policies:
  - attributes:
      name: system.user-names-self-manage
      type: attributeNames
      invert: true
      builtIn: true
    extraAttributes:
      names:
        - active
        - nameLocked
        - status
        - statusMessage
        - realmId
        - pathId
        - emailVerified
```

The list above is the default list without `attributes`. If you replaced
`user_self_manage` with your own allowlist, list `attributes` next to any `attributes.<key>`
entry. A dotted entry covers its path and everything below it: `attributes.tier` refuses `tier`
whatever it holds (`'gold'`, `{ level: 1 }`, `{}`), and `attributes.app` refuses a key carrying dots
below it (`app.theme`). An allowlist must therefore also list every prefix of a path it allows,
key segments included (`attributes`, `attributes.tier` for `attributes.tier.level`; `attributes`,
`attributes.app` for `app.theme`).

### A permission, role or policy name addresses the row no client owns

A name in the path of `GET /permissions/:id`, `GET /roles/:id`, `GET /policies/:id` and the
`POST /permissions/:id/check` and `POST /policies/:id/check` routes addresses only the row no
client owns. When a realm holds only a client-owned row of that name, the name answers `404`.
Address a client-owned row by its id, or by its name with `?clientId=<owning client id>`.

The two check routes also resolve a name without a realm (no `/realms/:realmId/...` prefix)
to the global row only, never to a row of some realm. Call the realm route to check a realm's
permission or policy by name, or use its id.

### `PolicyEngine` takes decision points

A resource server that builds its own `PolicyEngine` from `@authup/access` must move its evaluators
to a `LocalPolicyDecisionPoint`. The constructor takes `{ decisionPoints }`, and
`registerEvaluator` / `registerEvaluators` moved from the engine to the decision point. An engine
built the old way, `new PolicyEngine(evaluators)`, ignores the map: every policy is then
unevaluable and every check denies, without an error.

```typescript
import { LocalPolicyDecisionPoint, PolicyDefaultEvaluators, PolicyEngine } from '@authup/access';

const local = new LocalPolicyDecisionPoint(PolicyDefaultEvaluators);
local.registerEvaluator('my-type', new MyTypeEvaluator());

const engine = new PolicyEngine({ decisionPoints: [local] });
```

`new PolicyEngine()` without options keeps the built-in evaluators.

### The authorization catalog cache drops a grant it cannot resolve

`AuthorizationCatalogCache.createEvaluator` (`@authup/access`, re-exported by `@authup/server-kit`)
no longer throws `AuthorizationCatalogStaleError` when a grant names a permission or policy that a
fresh read of the catalog still lacks. It reads the catalog once more, then drops that grant (or
withholds that policy) for every caller of the read until it expires, so the check denies with a
`403` instead of failing the request. A resource server that mapped the error to a response sees it
less often; nothing needs to change.

A class of your own that implements `IAuthorizationCatalogCache` must add
`withCatalog(use)`, which the evaluators now call.

### Entity repositories take the lookup realm as an option

`IEntityRepository.findOneByName(name, realm)` and `findOneByIdOrName(idOrName, realm)` of
`@authup/server-kit` take an options object: `findOneByName(name, { realmKey })`. A string passed
as the second argument is ignored, so the lookup is no longer bound to that realm: update every
implementation and every call.

### `extractBearerToken` refuses a value that is not one token

`extractBearerToken` of `@authup/server-adapter-kit` (used by the node, web and socket.io adapters)
accepts only the token form of RFC 6750 after `Bearer` and one or more spaces. A header carrying two
values (`Bearer a b`), a repeated header line (`Bearer x, Bearer x`), surrounding whitespace or a
character outside that form is refused with `BearerTokenMalformedError` (`401`) instead of being
sent to the introspection. A JWT is always accepted.

### `@authup/client-web-kit` and `@authup/client-web-components` need validup 3

Both packages peer `validup` and `@validup/vue` `^3.0.0`. Upgrade both in an application that
installs them.

### MySQL without TLS must allow RSA key retrieval

<!-- Upstream: tada5hi/typeorm-extension#1538 (the closed-state message masks the driver's own error) -->

The MySQL driver no longer fetches the server's RSA public key over a connection without TLS,
since anyone on the network path could substitute their own key and recover the password.
MySQL 8 and 9 authenticate with `caching_sha2_password`: until the server has cached a user's
login (after every server restart, and on a fresh server), a client on a plain connection needs
that key. Without it, the first connection after such a restart fails, which can surface as
`Can't add new command when connection is in closed state`.

**Action required** for a MySQL database reached without TLS: connect over TLS (the `ssl` driver
option), hand the driver the server's key (`serverPublicKey`), or accept the risk on a trusted
network with `allowPublicKeyRetrieval`. Driver options go in `db.extra` in `authup.yml`, or as
JSON in `DB_DRIVER_EXTRA`. The variable is read only when `DB_TYPE` is set too, and then replaces
the file's `db.extra` as a whole (keep `ssl` or `serverPublicKey` in it):

```dotenv
DB_DRIVER_EXTRA={"allowPublicKeyRetrieval":true}
```

`npm create authup` sets this for the MySQL it bundles with docker compose, which shares a
private network with authup. PostgreSQL is not affected.

### Provisioned permission policies resolve in their own client and realm first

A provisioned permission's `policies: [name]` now resolves in the permission's own client, then
its realm, then among the global policies. A name that only existed in another realm is no longer
found and fails provisioning: declare the policy in the permission's realm (or client), or make
it global.

## v1.0.0-beta.78 (was: next release after v1.0.0-beta.77)

### Custom user and role attributes move under `attributes`

Operator data on users (the rows of `/user-attributes`, including those an identity provider
mapping writes) is no longer merged into the user record. It is a map under `attributes`, read
with `fields=+attributes` and filterable per key (`GET /users?filter[attributes.department]=sales`).
`locale` and `colorMode` filter the same way.
Roles gain the same map. Both are written as `attributes: { key: value }` in the user or role
body; a `null` value deletes the key, and keys the body does not name are kept. `locale` and
`colorMode` stay top-level user fields and are written through the user
(`POST /users/:id` with `{ locale }`); a `/user-attributes` row named `locale` or `colorMode` is
refused with `400`. Stored values read exactly as before. The first start after the upgrade
rewrites every value stored before it into its typed form, so an attribute filter
(`filter[attributes.<key>]`, `filter[locale]`) matches it. The pass runs before provisioning,
logs how many rows it converted and lengthens that start by one update per stored row. A stored
value longer than the 4096-character limit cannot be sent again through the user or role body:
write its row through `POST /user-attributes/:id` (or `/role-attributes/:id`) without a `value`
to keep it as is.

A custom attribute key consists of dot-separated segments of letters, digits and `_`, with `-` and
`:` inside a segment; a value is any JSON value but `null`, at most 4096 characters as stored (a
string as is, a number or boolean as its text, an object or array as JSON); an entity holds at
most 100 keys. Writes outside these rules answer `400`; a
stored key outside them stays readable but cannot be filtered. Existing values of any length are
kept. An attribute filter matches case-insensitively but accent-sensitively on every database, so
on MySQL `Dusseldorf` no longer matches `Düsseldorf`. A user's identity no longer carries a `clientId`, which was read
from such a row.

**Action required:** read custom user data from `attributes` (with `fields=+attributes`) instead of
the top level of `GET /users`, `GET /users/:id` and `/userinfo`. A policy that matched a custom
user key at the top level of a user record (an `attributes` policy on `department`, say) no longer
sees it there.
Upgrade clients built on `@authup/client-web-kit` together with server-core, since the kit writes
the preferences through the user.

### Identity-provider settings, policy options and realm settings are queryable

The protocol settings of an identity provider (`clientId`, `tokenUrl`, `scope`, `requiredAcr`, the
LDAP keys, ...), the options of a policy (`decisionStrategy`, `names`, ...) and the realm settings
(`registrationEnabled`, `passwordRecoveryEnabled`, `emailVerificationEnabled`) can be requested as
fields (`fields=+tokenUrl`) and filtered on (`decisionStrategy`, say). The JSON options of a policy
(`names`, `types`, `query`) can be requested but not filtered on. They are opt-in: a plain list and
record read answer as before. An identity-provider setting is served only on providers the caller may read
(`identity_provider_read`, `_update` or `_delete`; other rows come without it), and a filter on one
without that permission answers `400`. A secret (`clientSecret`, the LDAP `password`) is never
filterable. Identity-provider and policy values are stored as text without an index, so a filter
on one needs another key next to it (identity provider: `protocol`, `realmId` or `name`; policy:
`type`, `realmId` or `parentId`) and answers `400` alone. Settings stored before this release
are converted by the same pass at the first start, so a filter matches them too.

An update of an identity provider answers every stored setting, not only those the body carried.
A setting cleared with `null` is absent from the response and from later reads, not `null`.

A `/user-attributes` row of another user is readable with `user_read` (before: `user_update`
only). Writing it still requires `user_update`.

The domain events of an identity provider and a policy (`data` and `dataPrevious`) carry the
entity's columns only, never its settings or options.

The device authorization response carries the client's realm in `verification_uri_complete`
(`/device?realmId=<id>&user_code=<code>`), so the hosted page shows that realm's sign-up and
password-recovery options. `verification_uri` stays the configured address.

**Action required:**

- A client comparing a stored identity-provider setting against `null` after an update checks for
  its absence instead.
- A consumer of the domain events that reads a setting or an option from one (`clientId`,
  `query`, ...) reads the entity instead.
- A device client that builds the complete verification URI itself adds `realmId` to it, or keeps
  showing the deployment's default options.

### An included relation carries its realm columns

A sparse projection of an included relation now also answers the columns that relation's realm
check reads, as a read of that entity at the top level always did: `include=role&fields[role]=name`
answers `role.name`, `role.realmId` and `role.clientId`. `GET /schemas` lists these columns per
entity under `fields.required`.

**Action required:** an `attributeNames` allowlist policy that names an included relation's fields
(`role.name`) must name those columns too (`role.realmId`, `role.clientId`), or the read is refused.

### The status document moves to `/.well-known/authup-configuration`

The deployment status (version, public url, features, endpoints, consoles) is served at
`GET /.well-known/authup-configuration`, next to `/.well-known/openid-configuration`.
`client.status.get()` of `@authup/core-http-kit` reads the new path, and so does the auth
console. The document lists its own address as `endpoints.authupConfiguration`, and the landing
page links it.

`GET /` no longer answers the JSON. A request that does not prefer `text/html` is redirected
(`302`) to `<publicUrl>/.well-known/authup-configuration`, so a client of an earlier release that
follows redirects (the `@authup/core-http-kit` client does) still reads the document. This
redirect is a transition: from `v1.0.0`, `GET /` sends every request to the landing page
([#4008](https://github.com/authup/authup/issues/4008)).

**Action required:** point any script, probe or client that reads the status JSON from `GET /`
at `GET /.well-known/authup-configuration`, or let it follow the redirect (`curl -L`). Upgrade
server-core before (or together with) a consumer built on the new `@authup/core-http-kit`: the
new client does not fall back to `GET /`, so it answers `404` against a server that predates the
route. In a split deployment, upgrade the API before the auth console.

### `GET /` sends a browser to a landing page

A request to the API root that prefers `text/html` (a browser navigation) is redirected to the
auth console's landing page at `<authConsole.url>/`, which links the enabled consoles and the API
endpoints. Every other request (`Accept: application/json`, `*/*`, no `Accept` header, an API
client's mixed header) is redirected to the status document (see above). Both answers carry
`Vary: Accept`.

The render contract of `@authup/client-auth-console` is version `6`, which adds the `/` route. A
substituted auth console package (`AUTH_CONSOLE_PATH`) built against version 5 is refused at boot;
rebuild it against the current contract.

**Action required:** only for a substituted auth console package (rebuild it), or for a probe or
cache that requests `/` with a browser `Accept` header and expects JSON.

### Integer environment variables must be plain integers

An integer variable (`PORT`, `TOKEN_ACCESS_MAX_AGE`, `RATE_LIMIT_*`, `PASSWORD_MIN_LENGTH`,
`EVENT_LOG_*`, ...) accepts plain decimal notation only. A value such as `1h`, `3000x`, `0x10` or
`1e3` stops the boot with an error naming the variable, where it was cut to its numeric prefix
before (`TOKEN_ACCESS_MAX_AGE=1h` meant one second). The `DB_*` variables follow the same rule,
except that an invalid one counts as unset and does not fall back to its `TYPEORM_*` alias. A
`DB_LOGGING` list naming an unknown level is ignored as a whole. Boolean variables now accept any
case (`TRUE`, `False`).

**Action required:** replace any non-decimal value with a plain integer of the unit the variable
documents (seconds for the token ages).

### Events are findable per entity from the upgrade on

Every event is findable under the entity it names, and an entity write also records each row it
points at (such as the user and the role of a user-role assignment). `GET /events` filters on them
with `filter[references.refType]` and `filter[references.refId]`. Sign-in and token events
reference only their session or client; the user stays on the actor column. Events written before
the upgrade carry no references: they stay on the events page but do not appear in a per-entity
activity view.

**Action required:** none.

### `POST /logout` requires a JSON or urlencoded body

The `end_session_endpoint` answers a `POST` only for `application/json` (the auth console's
end-session call) and `application/x-www-form-urlencoded` (the OIDC `form_post` binding). A `POST`
without a `Content-Type` or with any other media type is refused with `415`, and a malformed
`Content-Type` with `400`, where it was forwarded to the auth console before. `GET /logout` is
unchanged.

**Action required:** none for a relying party following OIDC RP-Initiated Logout. A custom caller
posting to `/logout` must send one of the two media types.

### The `server/core` prefix and the worker's `GET /` are removed

Both were deprecated in the 1.0.0-beta line and are now gone:

- **The image no longer strips a `server/core` prefix** from the container command.
  `server/core start` fails as an unknown command.
- **The worker answers `GET /` with 404.** Its health lives at `/readyz` and `/livez`.

**Action required:** pass the CLI's own argument list as the container command (`start`,
`start worker`, `migration run`), and point worker probes at `/readyz` (and `/livez`).
The helm chart and the files `create-authup` writes already do both.

### Deleting a client deletes the roles and permissions it owns

The roles and permissions a client owns (`clientId` set) are deleted with the client, together
with every assignment of them to users, roles and clients. Before, they stayed behind as global
definitions with `clientId` cleared. Each removed row is audited and announced like a direct
delete. Deleting a user or a client also revokes its sessions first (with the back-channel logout),
and the delete is refused while one of them could not be revoked; repeating it retries the rest.

**Action required:** before deleting a client whose roles or permissions should outlive it,
recreate them as global or realm definitions and move their assignments over.

### A policy update keeps the options it does not name

`POST /policies/:id` and `PUT /policies/:id` keep every stored option of the policy that the body
does not name, and a `null` deletes one. Before, an update deleted the options it did not carry, so
a body changing only the `displayName` of an `identity` policy removed its `types` and let every
identity pass. The options are validated together with the stored ones, so clearing a required
option (the `query` of an `attributes` policy, the `types` of an inverted `identity` policy)
answers `400`.

**Action required:** a script that relied on an update dropping the options it omitted sends them
as `null` instead.

### A policy still in use cannot be deleted

Deleting a policy answers `409` while it, or a policy below it, is named by a permission grant,
a permission binding or a client's access gate. Before, the delete detached it, which left the
grant without its policy. Deleting a realm releases its own policies first and is not affected.

**Action required:** a script or provisioning step that deletes policies removes the grants,
bindings and access gates naming them first.

### The built-in role `client_admin`

The default provisioning adds the global role `client_admin`. It holds the permission, role and
assignment permissions at `own` reach under the system policy `system.client-owned` (a `clientMatch`
policy), so a client holding it manages only the permissions and roles it owns and their
assignments. Like the other built-in roles it is merged on every boot.

**Action required:** none, unless a global role named `client_admin` already exists. Provisioning
merges into it: it becomes built-in (no longer deletable or renamable) and gains these
permissions. Rename such a role before upgrading.

### Entity routes and `POST /register` accept JSON and urlencoded bodies only

Every entity route taking a body and `POST /register` answer `415` for a body sent without a
`Content-Type` or with any media type other than `application/json` and
`application/x-www-form-urlencoded`, before the request is handled.

**Action required:** a client sending such bodies as `text/plain`, `multipart/form-data` or
without a `Content-Type` sends `application/json` instead.

### `@authup/client-web-kit` moves its components to `@authup/client-web-components`

The kit is headless now. Its components, `buildVuecsInstallOptions`, the form defaults and the
`components` option of `install()` move to `@authup/client-web-components`, which registers global
components through its own `install(app, { components })`. The kit's `install()` keeps everything
headless (store, HTTP client, translator, validation) and still runs first.
`@authup/client-web-kit-theme` is `@authup/client-web-components-theme`, and `clientWebKitTheme`
is `clientWebComponentsTheme`. Also removed from the kit:

- `useTranslator`: use `useTranslate` from `@ilingo/vue`. It honors `ctx.locale` instead of
  always forcing the active locale, and a missing key or an empty-string translation resolves
  to `namespace.key` instead of the key or `''`.
- `syncTranslatorLocaleFromManager`: call `syncLocale(app, { match: matchLocale })` from
  `@ilingo/vuecs`.

`@authup/client-web-components` drops the per-junction assignment components
(`AUserRoleAssignments`, `AClientPermissionAssignments`, the single-pair `AUserRoleAssignment`
and the rest of both families) and `AJunctionAssignDialog`. `AJunctionAssignments` with the
matching junction definition (`USER_ROLE_JUNCTION`, ...) replaces them; its assign dialog comes
from `@vuecs/assignments`, a new peer dependency together with `@vuecs/table-card`, and a host
translates its labels by spreading `buildAssignmentDefaults()` into the defaults of
`app.use(vuecs, ...)`. `AIdentityProviderRoleAssignments` stays. `@authup/i18n` drops the unused
common keys `LOCKED`, `NOT_LOCKED` and `EMAIL_NOT_VERIFIED`.

**Action required:** an application built on the kit adds `@authup/client-web-components` (and
the components theme in place of the kit theme) and moves its component imports there. It keeps
the kit's `install()` with its headless options and calls the components package's `install()`
after it, moving only the `components` option over. It replaces the removed exports as listed
above.

## v1.0.0-beta.77 (was: next release after v1.0.0-beta.76)

### Provisioning binds a realm's relations after its entities

Within a realm, provisioning creates every permission, role, client and user first and makes
their permission, role and scope assignments afterwards, so an assignment no longer depends on
the order of the file. A permission or role a client declares is stored in the client's realm;
one that an existing deployment holds without a realm is given it on the next boot, together with
the role, user, client and identity-provider assignments and policy bindings that refer to it.

**Action required:** none for a fresh deployment. A client or user created by an earlier boot
under `createOnly` keeps the assignments it got then: give its entry `strategy: { type: merge }`
for one boot (or bind the permissions through the API) to add the ones the old order missed.

**May need action:** a permission is identified by its name, realm and client together. A
resource server that checks a provisioned client permission by `{ name, clientId }` alone matched
the permission without a realm; after the first boot it must pass the client's `realmId` too, or
the check finds no such permission and denies.

### A permission manager may assign roles over realm- and client-owned permissions

Assigning a role to a user or client, or mapping it from an identity provider, requires the
assigning actor to hold every permission of the role. A permission owned by a realm or a client
now also counts as held when the actor may update that permission (`permission_update`, with the
permission's own policies applied) and holds `permission_update` without a policy at least as wide
as the reach the role grants. The `admin` user therefore assigns application roles in every realm
and a `realm_admin` in its own. Binding such a permission directly to a user or client still
requires holding it.

**Action required:** none. A provisioning workaround that binds `admin` to an application's
admin role only to delegate it can be dropped.

### The admin and account console shells send a script policy

The admin console (`/console/admin`) and the account console (`/console/account`) answer their
page with a `Content-Security-Policy` that admits scripts from their own origin plus the one
inline script that carries the injected runtime configuration (by its sha256 hash). Requests
and form posts may go to the console's own origin and the API's, and `object-src` and
`base-uri` are `'none'`. The header used to deny framing only, which it still does.

Nothing changes for a deployment that serves the packaged consoles. It matters if something
adds scripts to those pages: a reverse proxy or CDN injecting a snippet, or a browser
extension the policy now blocks. A [head fragment](./theming.md#head-fragment) is not affected:
while `theme.fragmentsEnabled` is on, the consoles keep the framing-only header so fragment
scripts run.

**Action required:** none for most deployments. If a proxy injects scripts into the consoles,
turn the policy off per console with `adminConsole.cspEnabled: false` /
`ADMIN_CONSOLE_CSP_ENABLED=false` and `accountConsole.cspEnabled: false` /
`ACCOUNT_CONSOLE_CSP_ENABLED=false` (both default `true`).

### An unreachable authup is no longer an invalid token

A `TokenVerifier` rejects with an `UpstreamError` (`upstream_error`, HTTP 502) instead of a
`JWTError` (`invalid_token`, HTTP 401) for every failure that is not about the token, with the
original failure as `cause`:

- authup cannot be reached (connection refused, network error);
- a key fetch in local mode fails other than with 404 (an unknown `kid` stays `invalid_token`),
  or answers no usable key (no object, no `kty` or no `alg`);
- the introspection in remote mode answers anything but 200 or 400 (a 401 after the re-mint
  means the verifier's client is misconfigured), or answers no JSON object;
- the client credentials mint of remote mode fails.

An introspection answered 400 stays `invalid_token`: that request carries nothing but the
token. `POST /token/introspect` itself answers `200 {"active": false}` instead of 400
(`identity_invalid`) for a token whose subject no longer exists, so a deleted user's token is
reported `inactive_token`.

**May need action:** recognize the outage with `isUpstreamError` from `@authup/errors` and
answer 502 or 503 instead of 401.

### `RedisTokenCache` moves to `@authup/server-adapter-redis`

`@authup/server-adapter-kit` no longer exports `RedisTokenCache` and no longer declares `ioredis`
as a peer dependency, so a resource server using only `MemoryTokenCache` does not install
`ioredis`. The class lives in the new package `@authup/server-adapter-redis`, unchanged, with
`ioredis` (`^6.0.0`) as its peer dependency.

**Action required:** A resource server using `RedisTokenCache` installs
`@authup/server-adapter-redis` and imports the class from there.

### `@authup/client-web-kit` renames its pickers

The form pickers carry a `Form` infix: `APathPicker` and `AClientPicker` are
`AFormPathPicker` and `AFormClientPicker`, and the realm form picker
`ARealmPicker` is `AFormRealmPicker`. The login realm chooser `ARealmGrid` takes the freed name
and is `ARealmPicker`.

**Action required:** an application rendering the kit's pickers renames them. Rename the realm
form picker before the chooser: an unchanged `<ARealmPicker :value @change>` still resolves, now
to the chooser, which ignores `value` and emits `select` instead of `change`.

### `JunctionEntityService` declares `ownerRealm` instead of `ownerRealmKey`

A junction service built on `@authup/server-kit` names where its owner realm comes from in one
abstract member, `ownerRealm`: a column of the junction row (`{ key: 'roleRealmId' }`) or, for
an owner pinned to one realm, the realm or a resolver per row (`{ realm: 'blog' }`).

**Action required:** a subclass replaces `ownerRealmKey = 'roleRealmId'` with
`ownerRealm = { key: 'roleRealmId' } as const` and reads the column as `this.ownerRealm.key`.

## v1.0.0-beta.76 (was: next release after v1.0.0-beta.75)

### Health moves to `/livez` and `/readyz`

Every listener (API, worker, consoles) answers `GET /livez` and `GET /readyz`; see
[Health endpoints](./health.md). Three things change for an existing deployment:

- **The image `HEALTHCHECK` and `authup healthcheck` request `/readyz`** instead of `/`. On the
  API that fails while the database is unreachable, which `/` never did. Plain Docker and
  Compose only report it; Docker Swarm and autoheal containers restart an unhealthy container,
  so override the healthcheck with one against `/livez` there.
- **The worker's report gained a `checks` list**, and each component a `hung` flag. `healthy`
  and `components` are unchanged.
- **The worker's `GET /` is deprecated.** It answers what `/readyz` answers and will be removed
  in v1.0.0.

**Action required:** Point API probes at `/readyz` (readiness) and `/livez` (liveness, startup)
instead of `/`. Point worker probes at `/readyz`, and add a liveness probe on `/livez` if a
hung sweep should restart the worker. A console's `/healthy` keeps working.

### An `attributeNames` policy judges the names list when one is given

The `attributeNames` policy of `@authup/access` reads the `attributeNames` policy data key
(a list of field names) and, without one, the keys of the `attributes` record. With both keys
present it evaluated the union of the two; it now evaluates the names list alone.

**Action required:** A resource server that passes both `attributeNames` and `attributes` to
its own evaluations and relied on the record's keys being checked as well passes the names it
wants judged in `attributeNames`.

### A verification that runs out of time is no longer an invalid token

A `TokenVerifier` from `@authup/server-adapter-kit` (and with it the node, web and socket.io
adapters) that runs out of time rejects with an `UpstreamTimeoutError` (`upstream_timeout`,
HTTP 504) instead of a `JWTError` (`invalid_token`, HTTP 401). This applies without any new
option set, in three cases:

- a cached key load in local mode that takes longer than `jwkCache.timeout` (10 seconds by
  default);
- an introspection request in remote mode that takes longer than its bound (10 seconds by
  default), which was reported as a failed introspection;
- with `jwkCache: false`, a key fetch that takes longer than 10 seconds. That fetch had no
  bound at all before.

The new `timeout` option (seconds) sets the bound of the introspection request and of the key
fetch; a cached key load stops at the smaller of `timeout` and `jwkCache.timeout`. It does not
reach the client credentials mint of remote mode, which runs on the token creator's own client:
set that client's `timeout` (milliseconds) as well, or a creator that never answers still holds
the verification.

**May need action:** an error handler that answers every verification failure with 401 now
also does so for "authup did not answer in time". Recognize the timeout with
`isUpstreamTimeoutError` from `@authup/errors` and answer 503 or 504 instead, so a client
does not discard a token that may well be valid.

### The kit refreshes a token on a client of its own

`install()` of `@authup/client-web-kit` accepts `httpClient` as one instance or as a function
returning one. Given one instance, the renewal hook ran the token refresh on that instance; it
now runs it on a client rebuilt from the instance's configuration (defaults, headers,
transport). That copy carries none of the instance's hooks and is a plain `Client`, not a
subclass.

**May need action:** a host whose own hooks (retry, logging) must see the refresh request, and
a test that answers the refresh from a fake client, pass `httpClient` as a function.

### A mail has 30 seconds to be handed to the mail server

Every SMTP send ends after 30 seconds. The registration, password recovery and email code
requests wait for the send, and until now only the idle timeouts of the connection bounded it.

**May need action:** a relay that takes longer than that to accept a message fails these
requests. As with any other failed send, a registration is rolled back.

### Console scripts are served as `text/javascript`

The consoles answer `.js` and `.mjs` files with `text/javascript` instead
of `application/javascript`.

**Action required:** a reverse proxy that names the content types it compresses or caches
lists `text/javascript` as well, for example in nginx:

```nginx
gzip_types text/plain application/xml text/css text/javascript application/javascript;
```

## v1.0.0-beta.75 (was: next release after v1.0.0-beta.74)

### The read cache opens its own Redis connection

With Redis configured, the server opens one more Redis connection for its read cache. That
cache needs Redis 5 or newer and a `maxmemory-policy` of `noeviction` or one of the
`volatile-*` policies. Its keys sit under `authup:`, behind the configured Redis `keyPrefix`
when there is one (`<keyPrefix>authup:`). The keys of the previous cache (`db:*`) expire on
their own within a minute; nothing has to be removed by hand.

During a rolling upgrade, replicas of the previous version and of this one invalidate
different keys. A write made on one is visible on the other after at most a minute; a user or
client deactivation is the case that matters. Upgrade all replicas together if that window is
not acceptable.

If Redis is unreachable while a write commits, the server that wrote answers its cached reads
from the database for the next minute. Other servers sharing that Redis may serve the
previous value for up to a minute.

**Action required:** A deployment on a Redis older than 5, or with an `allkeys-*` eviction
policy, upgrades Redis or changes the policy before the upgrade.

### The Redis client is ioredis 6

The server talks to Redis through ioredis 6. It negotiates RESP3 on Redis 6 and newer and falls
back to RESP2 on older servers, and it sends a TCP keepalive every 30 seconds.

`@authup/server-kit` and `@authup/server-adapter-kit` declare `ioredis` `^6.0.0` as a peer
dependency and no longer bring their own copy. `@authup/server-kit` exports `RedisValueStore`
(redis-extension's `ValueStore`) in place of `RedisJsonAdapter`: its value type sits on the
class, `get(key)` takes none, `set()` resolves a boolean and `get()` rejects on a connection or
wrong-type error. `RedisCache` and `RedisTokenCache` keep their constructors, and their `get`
still reads those errors as a miss.

**Action required:** A resource server or application using `@authup/server-kit` or
`@authup/server-adapter-kit` installs `ioredis` 6 next to it (npm does so for a project that
has no other ioredis; one pinned to ioredis 5 upgrades it). Code using `RedisJsonAdapter`
moves to `RedisValueStore`. Deployments of the server need no change.

### An inverted policy over a part that cannot be evaluated denies

A policy that cannot be evaluated is reported as not evaluable rather than as an ordinary
denial, and `invert` is never applied to it. That covers an unknown policy type, a
configuration its validator refuses, a composite without children, an attributes query that
does not parse, and data the policy needs that is missing or malformed: no identity, an
identity without a grant list, attributes given as `null` instead of an object, or attribute
names that are not a list of strings. An identity holding no grants is unaffected: its binding check settles false and
inverts.

An inverted composite policy over such a child, and an inverted `permissionBinding` policy
whose grant carries such a junction policy, therefore deny where they passed. An inverted
`unanimous` composite still passes when another of its children settles false. Application
access policies and identity-provider enrollment policies are evaluated the same way, so an
inverted composite over a broken child there refuses the sign-in to the application or the
enrollment.

A custom policy evaluator that reports a pending result with a `condition` by itself (not
through `toCondition`) must also state `failCondition` for a negating parent to lower it;
without it such a list read is answered row by row.

A `date` or `time` policy whose `start` or `end` is exactly `0` (the epoch) applies that bound.

**Action required:** Review policies with `invert` set whose children could fail to evaluate,
including those bound as application access or enrollment policies.

### The introspection lists a grant whose policy the catalog cannot project

A grant whose junction policy the server cannot project (a policy type it has no validator
for, or a configuration its validator refuses) is listed in `permissions` of
`POST /token/introspect` and `GET /sessions/@me/introspect`, and `GET /authorization` carries
that policy with the part that cannot be projected as a withheld node. Such a grant was left
out of both. The rest of the policy still decides where it can: a `unanimous` composite with
another child that settles false is false, an `affirmative` one with a child that settles true
is true. Only where the withheld part would have to decide is the grant one that cannot be
evaluated. `createAuthorizationEvaluator` from `@authup/access` reaches the server's verdict
in each case, also under an inverted binding check.

**Action required:** None for a consumer built on `createAuthorizationEvaluator`. A consumer
that reads `permissions` as a set of names sees the name of such a grant, as it already sees
the name of any grant restricted by a junction policy.

## v1.0.0-beta.74 (was: next release after v1.0.0-beta.73)

### `@authup/client-web-kit` normalizes `cookiePath` and skips the shadow cleanup for host cookie functions

The store writes and clears its cookies on `cookiePath` with a leading `/` and without a
trailing `/`: a `cookiePath` of `/ui/` is written as `/ui`. When the kit writes the cookies
itself, the session left on the raw `/ui/` is cleared on the first load after the upgrade, so
each browser signs in once more.

The install-time cleanup of store cookies on other paths (the copies written before the path
was pinned) now runs only when the kit writes the cookies itself. A host passing `cookieSet` or
`cookieUnset` no longer receives those unsets, unless it sets `cookieShadowCleanup: true`. A
store that keeps no cookie paths (for example over `sessionStorage`) therefore keeps its session
across a reload.

**Action required:** A host whose own `cookieUnset` compares `options.path` against a
`cookiePath` with a trailing slash must compare against the normalized form, or drop the check.
Otherwise it ignores the store's own unsets and a sign-out leaves the tokens in place. The
consoles, `@authup/client-web-nuxt` and a host passing no `cookiePath` need no change.

## v1.0.0-beta.73 (was: next release after v1.0.0-beta.72)

### Node.js 26 minimum

All Authup packages require Node.js `>=26.0.0`. The Docker image and CI use Node.js 26.

**Action required:** Upgrade Node.js before installing or updating a bare-metal deployment,
CLI, or application that consumes Authup packages. Docker deployments receive the runtime
with the updated image; no separate host Node.js upgrade is needed.

### Changing a composite policy's children needs authority over it

Creating a policy with a `parentId`, moving a policy to another parent, detaching it
(`parentId: null`) and deleting a policy that has a parent now need `permission_update`
on the parent, evaluated in the parent's realm. A realm administrator can therefore no
longer change the composite policies of another realm or the global ones. Attaching a
child to a built-in policy is refused for every caller. The nested `children` of a
composite are checked for `permission_create` in their own realm, and a nested child
without a `realmId` is global, so a realm administrator names its realm on each child.

Deleting a composite deletes every policy below it, so the delete now needs
`permission_delete` on each of them in its own realm, and it is refused when one of them
is built-in. A realm administrator can no longer delete its composite while a global or
foreign policy sits below it; an administrator with authority over that policy detaches it first.

Provisioning already removes, on every start, a child of a built-in policy that its
source does not declare: it is deleted when no permission binds it, and detached
otherwise. Review the detached policies after the upgrade.

### A user's first second factor ends its other sessions

- A user's first confirmed second factor (a confirmed TOTP or WebAuthn device, a first
  recovery-code set, an email factor) ends every other session of that user, federated
  sign-ins included, with their refresh tokens and back-channel logout. The session the
  user enrolled from is kept. The revocation runs after the factor is saved: if it fails,
  the failure is logged, the enrollment still succeeds and the other sessions stay valid,
  so end them through the session API.
- An email factor an administrator enrolls for a user ends all of that user's sessions.
- Adding a further factor ends nothing.

### Managing your own factors needs a session that passed one

Once a user holds a confirmed second factor, its own requests to enroll another factor,
confirm a pending device, regenerate the recovery codes or delete a device are refused
with `400 mfa_required` unless the session they come from passed a second-factor
challenge. This includes the session the first factor was enrolled from: it completes a
challenge (`POST /authenticators/challenge`) or signs in again with the factor.
Sessions of a federated sign-in, administrators managing another user's factors and
deployments with `MFA_ENABLED=false` are not affected.

### A user, client or folder update can answer 409 under concurrent writes

An update of a user, a client or a folder is authorized against the row it read. When
another write changes that row before the update is stored, the update is authorized
again against the changed row and retried. It answers `409` (`entity_conflict`) when the
row keeps changing over three attempts; retry the request.

### A password or email change invalidates a pending reset link

A password-reset link mailed before the user's password or email address changed no longer
works. Changing the password through the API or a console, or changing the address (an
identity provider's attribute sync included), clears the pending reset code. Request a new link if one is still needed.

### An included relation follows the reader's reach of that entity

A related row joined onto a response (`include=role`, `include=accessPolicy`, or a
`fields[relation]` projection) is now checked against the reader's own read access to that
entity, as if it were read on its own route. When the reader may list the parent row but
not that related row, for example a role of another realm or a global row under an `own`
grant, the relation is left out and the parent row is returned with its reference column (`roleId`) only.
Readers with unrestricted access see no change. A sparse `fields[relation]` list is checked
against the whole related row and still answers with the requested columns only.

A filter or sort key through such a relation (`filter[role.name]`, `sort=user.name`) is
ignored for a restricted reader, and refused with 400 on a bulk delete
(`DELETE /sessions`). Filter on the reference column (`roleId`, `userId`) instead.

## v1.0.0-beta.72 (was: next release after v1.0.0-beta.71)

### `POST /authorization/check` answers realm- and client-owned permissions

The batch check evaluated global permission definitions only, so a permission owned by a
realm or a client never reached the answer, and `usePermissionCheck` denied it in every
console even though the introspection listed the grant (#3769). The route now selects
definitions by their owner and names that owner on every entry. This is a breaking change
to the request and the response.

**Action required**

- **Upgrade the server and `@authup/client-web-kit` together.** An older kit against a
  newer server, or the reverse, reads the wrong keys and lands on a deny-all evaluator,
  so every permission-gated control disappears. Nuxt consumers bump
  `@authup/client-web-kit` and `@authup/client-web-nuxt` in the same step.
- **`realms` is renamed to `targetRealms`**, in the request and in each answer entry. It
  keeps its meaning: the resource realms each permission is checked against (`own`,
  `ownOrNull`, the default, or a list of realm ids and `null`).
- **`realms` and `clients` now select which definitions are evaluated.** Both read the
  same way and default to `[null]`, the global definitions only, so a request naming
  neither gets the answer it got before:
  - `own` is the caller's own realm, or the client the request's token was issued to
    (for a user and a client subject alike). A request without a token client (a
    console session, Basic) has no own client.
  - `ownOrNull` adds `null`, the unowned definitions.
  - `granted` adds, on top of `ownOrNull`, the realm or client owning every definition
    the identity holds a grant of. It is how a user of one realm reaches a permission
    another realm (or client) owns without naming that owner; the kit store asks for
    it on both selectors. `targetRealms` does not accept it.
  - A list is taken as given and capped at 4 entries; an unknown id selects nothing.
- **Each answer entry names its definition**: `{ name, realmId?, clientId?, targetRealms }`,
  with `realmId` and `clientId` omitted when null. One name may now appear several times,
  once per owner, so key your lookups by name and owner. With `@authup/access`,
  `createAuthorizationCheckEvaluator` does this for you.
- **A bare name still checks the global definition only.** A check gating an owned
  permission (one provisioned in a realm, or owned by a client) must name its owner by
  id, or it stays denied:
  - `usePermissionCheck({ name, realmId, clientId })` in `@authup/client-web-kit`, and
    the `realmId` / `clientId` props of `APermissionCheck`;
  - a route-meta entry `{ name, realmId?, clientId? }` instead of a plain name in
    `@authup/client-web-nuxt`, alone or mixed with names in one array;
  - the `realmId` / `clientId` fields of `evaluateRecord`, `evaluateRecordOneOf`,
    `reachesRecord`, `reachesRecordOneOf` and `evaluateRecordUpdate` in `@authup/access`.
- **`GET /authorization` is camelCase.** Each definition in the catalog carries
  `realmId`, `clientId` and `decisionStrategy` instead of `realm_id`, `client_id` and
  `decision_strategy`, and `@authup/access` refuses a catalog in the old shape, so a
  resource server upgrades `@authup/access` together with the server. The grant list on
  the introspection response (`permissions`) is unchanged and stays snake_case.

### A missing `realmId` creates a global permission, role, scope or policy

On create, a body that omits `realmId` and one that sends `realmId: null` now
mean the same thing. For permissions, roles, scopes and policies that is a
global row; a missing `realmId` used to put the row into the realm of the
caller. Users, clients, paths and identity providers keep landing in the
realm of the caller without a realm, and now accept `realmId: null` on create
as well, with the same meaning (it used to be refused as an invalid uuid).

**May need action**

- **Scripts and integrations that create these four entities without
  `realmId`.** They now create global rows. To keep creating them in a realm,
  send that realm's id as `realmId`, or use the nested route
  (`/realms/:realmId/permissions`, `/realms/:realmId/policies`) where one
  exists.
- **Realm admins.** Creating a global row needs a create grant that reaches
  global rows (`realmScope: ownOrNull` or `any`); the built-in `realm_admin`
  role holds its create grants at `own`. A realm admin that omits `realmId`
  is therefore refused with `403` and must send its realm id. The admin
  console already does.
- **Updates and upserts by name address the global row.** A
  `PUT /<entity>/<name>` or `POST /<entity>/<name>` of a permission, role,
  scope or policy without `realmId` now looks up the global row of that name
  only. An integration that relied on such a call reaching the row of its own
  realm gets `404` on `POST`, and on `PUT` creates a global row instead. Send
  `realmId` in the body, or use the nested route
  (`/realms/:realmId/permissions/<name>`, `/realms/:realmId/policies/<name>`)
  where one exists. A key that is a uuid is unaffected.
- **A `realmId` that names no realm is refused.** An update or upsert
  (`PUT` / `POST /<entity>/<key>` of a user, client, identity provider,
  permission, role, scope or policy) whose body names a realm that does not
  exist answers `400`; for users, clients and identity providers it used to
  look the name up in every realm. A realm that exists but holds no such row
  still answers `404` (or creates it on a name `PUT`).
- **A user, client or identity provider name without `realmId` addresses the
  caller's realm.** `PUT /users/<name>`, `POST /users/<name>` and the same
  calls on `/clients` and `/identity-providers` without `realmId` (or with
  `null`) used to look the name up in every realm and could update the row of
  another realm. They now look it up in the realm of the caller only, the
  realm a create with the same body would write: a `PUT` creates the row there
  when that realm holds none, a `POST` answers `404`. Send `realmId`, or
  address the row by its uuid, which is unaffected.
- **An unknown realm in the route answers `404` for a uuid too.**
  `/realms/<uuid>/...` with a uuid that names no realm used to pass through and
  answer as if the realm were empty; it is now refused like an unknown realm
  name.
- **A name upsert with a `realmId` addresses the row owned by no client.**
  `PUT /roles/<name>` (and the same for permissions) with a `realmId` and no
  `clientId` addresses that realm's role of that name owned by no client, even
  when a client-owned role of the same name exists there; send `clientId` to
  address the owned one.
- **An update keeps its name across realms.** Updating a realm's role,
  permission, scope or policy while sending its unchanged name no longer
  answers `409` when a global row of the same name exists.
- **Client-owned permissions and roles follow their client.** A permission
  or role created with a `clientId` and no `realmId` lands in the client's
  realm, and one whose `realmId` differs from the client's realm is refused
  with `400`. A name upsert carrying a `clientId` and no `realmId` addresses
  that client's row in that realm; one without a `clientId` addresses only the
  row of that name owned by no client.
- **The owning client of a permission or role can no longer be changed.**
  `clientId` is create-only, like `realmId`: an update cannot change the
  owner. A name-keyed update still uses `clientId`, together with `realmId`,
  to pick the row it addresses, so `PermissionUpdatePayload` and
  `RoleUpdatePayload` keep both fields. To give a permission or role another
  owner, delete it, create it again with the new `clientId` and re-assign the
  grants that referenced the old row.
- **Custom permissions created without `realmId` reach every realm admin.** A
  permission that is not built in, has no realm and names no `clientId` is
  global. The built-in `realm_admin` role is not granted it on create; it
  picks it up when the server next starts, since provisioning grants
  `realm_admin` every global permission without an owning client (realm
  create, update and delete excepted) at `realmScope: ownOrNull`. From then
  on every realm admin can use it inside its own realm. Create it with a
  `realmId` to keep it to one realm. A permission with a realm, which
  includes every client-owned one, is not granted to the built-in
  `realm_admin` at all.
- **Rows created under the old rule are not moved.** A permission, role, scope
  or policy that an integration meant to be global but that landed in the
  caller's realm (typically `master`) stays there, since `realmId` cannot be
  changed on update. Find them with
  `GET /permissions?filter[realmId]=<master realm id>` (and the same filter on
  `/roles`, `/scopes`, `/policies`), then delete each one and create it again
  without `realmId`. Re-assign the grants that referenced the old row.

## v1.0.0-beta.70 (was: next release after v1.0.0-beta.69)

### Single-record checks are matched against the record's realm

Every check on one stored record now names that record's realm, so a grant's
realm scope is applied where it used to neutral-pass.

**May need action**

- **Realm update and delete are checked for realm reach.** A realm's own realm
  is the realm itself, so a `realm_update` or `realm_delete` grant at the
  default `own` reach now manages only the actor's own realm, and one at
  `realmScope: none` manages none. Re-grant it at `any` where an actor manages
  other realms. The built-in `admin` role already holds both at `any`.
- **Self-manage grants are checked for realm reach.** A user or client editing
  itself, rotating its own client secret or writing its own user attributes is
  now matched against its own realm. A `user_self_manage` or
  `client_self_manage` grant at `own`, `ownOrNull` or `any` keeps working; one
  stored at `realmScope: none` (which reaches nothing) no longer permits
  self-edits. Re-grant it at `own` where self-service is intended.
- **A role attribute takes its realm from the role it is attached to.**
  `POST /role-attributes` names the role by `roleId` (or by the `id` of a
  `role` object, `roleId` winning). A `realmId` inside a `role` object is
  ignored, so an attribute can no longer be written onto a role outside the
  actor's reach, and a body naming no role answers `400`.
- **`@authup/server-kit` integrators.** `AbstractEntityService.resourceRealmMatch`
  is removed and `evaluateUpdate` requires a `{ realm: (row) => ... }`
  resolver. Use `evaluateRecord`, `evaluateRecordOneOf` and
  `evaluateRecordUpdate` from `@authup/access`, which refuse an undefined
  realm instead of skipping the realm check.

### A token's scope restricts its grants, never its identity

A bearer whose token lacks the `global` scope is now evaluated **with** its
identity and **without** its grants. Before, the identity itself was withheld.

**May need action**

- A permission or policy whose tree reads only the identity (an `identity`,
  `realmMatch`, `date` or `time` policy, with no permission-binding policy) now
  evaluates for such a token instead of denying. Every permission bound to the
  default `system.default` policy still denies, since that policy needs a
  grant. Check operator-defined permissions that were unbound from
  `system.default` if a scope-restricted token must not reach them.
- `POST /permissions/:id/check` and `POST /policies/:id/check` without an
  `identity` evaluate such a token as itself with no grants, rather than with
  no identity (the beta.66 note below describes the behaviour before this
  release). Naming another subject still requires `permission_check`.

### Server adapters verify tokens through vouchly

`@authup/server-adapter-kit` (and with it the node, web and socket.io adapters)
verifies tokens through [vouchly](https://github.com/tada5hi/vouchly), which uses
[jose](https://github.com/panva/jose), instead of the native
`@node-rs/jsonwebtoken`. It caches signing keys and verification results.

**May need action**

- **RSA signature keys must be 2048 bits or larger.** An adapter refuses to
  verify with a shorter RSA key, so it rejects every token such a key signs,
  with a message naming the key size. Importing a shorter RSA key through
  `POST /keys` is now refused. Keys authup generates are 2048 bits. If you
  imported a shorter one, generate a new signature key in that realm (it takes
  the highest priority) and disable the old one; adapters cannot verify its
  tokens anyway, so users signed in with them sign in again.
- **Renamed cache exports.** `MemoryTokenVerifierCache`, `RedisTokenVerifierCache`
  and `ITokenVerifierCache` are now `MemoryTokenCache`, `RedisTokenCache` and
  `ITokenCache` (vouchly's cache port, re-exported). A custom cache implements
  `get(key)` / `set(key, entry, ttl)` over vouchly's `TokenCacheEntry` rather
  than over the verification result, and is keyed by a hash vouchly computes,
  never by the token itself. Entries a `RedisTokenVerifierCache` wrote are not
  read again and expire on their own.
- **What a result cache costs.** As before, a `TokenVerifier` caches results
  only when you pass `cache`. A cached result is served until the token's
  `exp` without asking authup again: in local mode it outlives a disabled or
  deleted signing key, in remote mode a revoked token. `maxRemoteCacheTTL`
  (seconds) bounds the remote case; `0` still means no bound.
- **`realm_id` must be a uuid.** Local mode refuses a token whose `realm_id` is
  not a uuid before asking authup for a key. authup always issues the uuid; a
  name or a path segment would change the key URL.
- **Shared caches are namespaced.** A cache passed in gets the namespace
  `authup:<local|remote>:<baseURL>`, so a local and a remote verifier of one
  deployment never serve each other's results. Verifiers with different
  configurations sharing one cache set `cacheNamespace` apart.
- **`verifyLocal` and `verifyRemote` are removed.** Call `verify`; the mode
  follows from `creator` as before. A subclass overriding `verify` keeps working.
- **New `jwkCache` option.** Local mode caches each signing key per realm and
  key id for 300 seconds and gives up on a key fetch after 10 seconds
  (`jwkCache: { ttl, timeout }`); `jwkCache: false` fetches the key for every
  verification. A disabled or rotated key therefore reaches an adapter within
  the key TTL, for every token whose result is not cached (see above).

**No action expected**

- Remote mode mints its client-credentials token once and re-mints it when the
  introspection endpoint answers 401, instead of failing every request until
  the process restarts.
- Errors keep authup's codes: `expired_token` for an expired token,
  `inactive_token` for a token introspection reports inactive, and
  `invalid_token` for everything else, including an introspection request that
  failed (its message names the status). In remote mode a three-segment token
  that does not decode is now refused locally as `invalid_token` instead of
  being introspected (authup answered such a token `inactive_token`).

Tokens authup issues are unaffected by the following, which only a token from
another issuer could hit. An adapter now rejects a token that:

- is not three unpadded base64url segments (trailing `=`, whitespace),
- carries an unrecognised `crit` header parameter or `b64: false`,
- has a non-numeric `exp`, `nbf` or `iat`.

A token that is both not yet valid and already expired is reported as invalid
rather than expired.

## v1.0.0-beta.69 (was: next release after v1.0.0-beta.68)

### Security hardening that changes behaviour

This release tightens a number of defaults and checks. Most need no action;
the ones that can break an existing setup come first.

**May need action**

- **Tokens are bound to their realm.** A token is accepted only when its
  subject and its session belong to the realm the token names (API requests,
  the refresh grant, introspection, RP-initiated logout). Tokens authup issues
  always meet this. Importing your own signature key material now needs a
  key-create grant that reaches beyond your own realm (the global `admin` role
  has it); realm administrators can still generate signature keys but no longer
  import them. A resource server verifying tokens locally against the JWKS
  trusts the subject of any key of the token's realm. Signature keys imported
  under the earlier rules stay trusted: review imported signature keys and
  disable or rotate any a realm administrator imported. On a Redis cache, drop
  the `oauth2_token_claims*` keys once after the upgrade: a token verified
  before it is served from that cache without the new key check until it
  expires. An in-memory cache is cleared by the restart.
- **Provisioning `createOnly`.** A user, client or role entry binds its
  declared roles, permissions and scopes only when it creates the row. An
  existing row under that name receives none of them. Use `strategy: merge`
  where relations must be applied to an existing row. Built-in rows (the system
  clients, `admin`, `realm_admin`) are the exception.
- **`realm_admin` and global roles.** The built-in `realm_admin` holds the
  role-permission write permissions at `own` reach, so it can no longer change
  the permission bindings of global roles. A data migration narrows existing
  deployments; a reach an operator customized to something other than
  `ownOrNull` is left alone. sqlite databases run no migrations, so they keep
  the old reach until they are provisioned from scratch.
- **Client reads are realm-gated.** `GET /clients`, `GET /clients/:id` and
  `GET /clients/@stats` honour the reader's realm reach like every other
  realm-bound entity. A grant at `own` / `ownOrNull` no longer sees another
  realm's clients, and a foreign client record answers 403.
- **Cross-realm policy references are refused.** `POST /permission-policies`
  and a client's `accessPolicyId` accept only a global policy or one of the
  permission's (client's) own realm (400 otherwise). A client still saves while
  its existing binding is left as it is, but an `accessPolicyId` naming
  another realm's policy now denies every login to that client. Rebind such
  clients to a global policy or one of their own realm.
- **SMTP verifies the relay certificate** for every form. A relay with a
  self-signed or untrusted certificate needs `rejectUnauthorized: false` in the
  `smtp` object (next to `connectionString` too), or
  `?tls.rejectUnauthorized=false` on a connection URL given through the
  environment.
- **Request bodies are capped at 10mb** after decompression, and
  `middlewareBody`, `middlewareCookie` and `middlewareQuery` are now honoured.
  A `middlewareBody` object applies per parser on top of the default: a parser
  stays on and capped unless the object turns it off (`false`) or names its own
  `limit`.
- **Rate limiting runs in two stages.** Before authentication a source
  address may cause 300 failed authentications a minute: a wrong Basic
  password on a protected route, a wrong client secret, or a bearer that is
  not a token this deployment signed. Valid requests are not counted there,
  and neither are an expired or revoked token, a token whose signing key was
  disabled or deleted (answered `inactive_token`), nor a request without
  credentials, which is what the users of a large network behind one NAT
  address cause in ordinary use (every access token is renewed after a
  `401`). Once the failures reach the limit the address is refused as a
  whole for the rest of the minute. A split deployment's auth console
  forwards the visitor's access token when it renders a page, so after 100
  refused tokens in a minute it renders logged out until the minute ends,
  which keeps its own address below that limit. The Swagger UI at `/docs` is now
  limited by the anonymous budget below. After authentication
  a request counts against its identity (users 6000, clients 300000 a minute)
  and an anonymous one against its address (1200 a minute), so users sharing
  an address no longer share a budget. The three budgets are configurable on
  their own (`rateLimitAnonymousMax`, `rateLimitUserMax`,
  `rateLimitClientMax`, env `RATE_LIMIT_*_MAX`); raise the anonymous one when
  many users sign in from one address. A `middlewareRateLimit` object still
  configures the second stage only, and a numeric `max` in it replaces all
  three budgets, so prefer the dedicated keys.
- **`USER_ADMIN_ENABLED`** must be a recognized boolean (an unrecognized value
  fails the start), and `false` now deactivates an existing default admin on
  the next start. Setting it back to `true` does not reactivate the admin:
  reactivate it through another admin, or provision the master realm's `admin`
  user with `active: true` and `strategy: { type: merge, attributes: [active] }`
  for one start. A production process configured with the default admin
  password logs a warning.
- **HTTP Basic and MFA.** With `userAuthBasic` and `mfaEnabled` both on, Basic
  user credentials are refused for a user holding a confirmed authenticator.
  Scripts acting as such a user must authenticate as a confidential client.
- **HTTP Basic names resolve in a known realm.** A Basic user or client NAME
  is looked up in the route realm and then the master realm under
  `/realms/<realm>/...`, and in the master realm alone on every other route; it
  is no longer matched in an arbitrary realm. A script authenticating by name
  as a user or client outside the master realm must call its own realm's
  routes (`/realms/<realm>/users` instead of `/users`) or send the identity's
  id instead of its name.
- **Token parameters travel in the body.** `/token/introspect` and
  `/token/revoke` refuse a `token` query parameter (400).
- **Attributes policies** can no longer be written with a `$regex` operator in
  their query (400). Use `$startsWith`, `$endsWith`, `$in` or equality.
  Existing policies are unaffected.
- **Authorization codes** are 256-bit and expire after 5 minutes, independent
  of the access-token lifetime.
- **Realtime bus payloads.** Entity events on the redis and socket.io bus no
  longer carry the columns withheld from default reads (`select: false`: user
  email, password and reset hashes, client and authenticator secrets), and
  entity audit rows no longer record email changes. A bus consumer that
  mirrors an email or a secret from these events must read it through the API.
- **Server adapters (local mode)** fetch the signing key from the token's own
  realm (`/realms/<realm_id>/jwks/<kid>`) and refuse a token without
  `realm_id` or with a non-uuid `kid`.
- **Rate limiting behind a proxy.** With `trustProxy: true` (the default) the
  limiter keys on the `X-Forwarded-For` value a client sends. Pin `trustProxy`
  to the hop count or proxy address of your deployment.
- **Activation and reset codes** are stored as a SHA-256 digest, and a data
  migration converts codes already issued. On sqlite (no migrations), and for
  codes an older replica writes during a rolling upgrade, a link mailed before
  the upgrade stops working: activate such users through an admin and ask for a
  new reset mail. Stop older replicas before newer ones serve activation and
  reset.

**Users sign in again, sessions end**

- Disabling or deleting a signature key ends the tokens it signed at once (a
  per-key mark checked on every verification; re-enabling the key makes its
  unexpired tokens valid again). Without a shared Redis cache the mark applies
  on the replica that handled the change. Token verifications cached by an
  older release are ignored after upgrading.
- Resetting a password ends every session of the user; changing a password
  ends every other session. An authorization or device code minted before a
  sign-out, password change or deactivation can no longer be redeemed.
- Deactivating a user or client ends its sessions and refuses its access
  tokens right away. Whatever wrote the deactivation (the API, or a
  provisioning MERGE such as `USER_ADMIN_ENABLED=false`), the token endpoint
  refuses to refresh or redeem for the subject (`invalid_grant`) and
  introspection reports its tokens `active: false`, as it does for a token
  whose session has ended. Resource servers verifying locally against the JWKS
  still accept an issued access token until it expires.
- On https deployments served at the root of their host, the console session
  cookie is named `__Host-authup_session`, so console users sign in once more
  after upgrading. http and sub-path deployments keep `authup_session`.
- The kit store writes its token cookies with `SameSite=Lax` and, on https
  pages, `Secure`; `@authup/client-web-nuxt` sets `Secure` on server-side
  writes too when the request is https (behind a TLS-terminating proxy, send
  `X-Forwarded-Proto: https`). Send `Strict-Transport-Security` from your
  reverse proxy.

**No action**

- `POST /password-forgot` answers an unknown user or address with the same
  `202` and body as a known one (no mail is sent).
- Token introspection reports only access and refresh tokens; an id_token or
  an MFA login ticket answers a bare `{ active: false }`.
- A client managing itself can no longer change its own `grantTypes`.
- LDAP `userFilter` / `groupFilter` templates insert the login name and entry
  values as literal filter values, so special characters never change the
  filter.
- With the failed-login throttle on, concurrent attempts for one account from
  one address beyond the threshold are refused while the others run
  (`retryAfter: 1`); only failed attempts lead to the full-window refusal.
- The access log no longer records the `codeRequest` and `redirect` query
  parameters.

### MySQL replication is supported again

The timezone pin no longer refuses a MySQL `replication` setup: every master
and slave session runs in UTC like a single connection does. A deployment
that moved off replication because the boot refused it can configure it
again under `db.replication`.

## v1.0.0-beta.68 (was: next release after v1.0.0-beta.67)

### The worker opens a health port

`authup start worker` now answers `GET /` on `core.worker.port`
(`WORKER_PORT`), which defaults to `PORT`: 200 while its sweeps succeed, 503
once one has gone five minutes without a successful pass. In a container
nothing changes except that the image healthcheck now works, so drop a
`healthcheck: disable: true` override from the worker service. A host that
runs `authup start` (or `start core`) and `authup start worker` from one
environment must now set `WORKER_PORT` on the worker, or it fails to boot
with `EADDRINUSE`. See [Worker](./worker.md#health).

### Removed kit APIs

`@authup/client-web-kit` drops the store API that was deprecated in favour of
`status` / `lastAuthOrigin`, plus three aliases. There is no compatibility layer;
code still using any of these no longer compiles.

| Removed | Use instead |
|---|---|
| `store.loggedIn` | `store.status === StoreAuthStatus.AUTHENTICATED`, or `!!store.accessToken` where only token presence is meant |
| `store.setAccessToken()`, `setRefreshToken()`, `setAccessTokenExpireDate()`, `setIdToken()` | `store.login()`, `store.exchangeAuthorizationCode()`, `store.loginWithTokenGrant()` or `store.applyTokenGrantResponse()` |
| `store.setRealm()` | nothing: the realm comes from the token introspection during `resolve()` / `login()` |
| `store.setCookiesRead()` | nothing: kit-internal |
| `StoreDispatcherEventName.LOGGING_IN` / `LOGGED_IN` | `store.status` (`authenticating`) and `store.lastAuthOrigin` (`login`) |
| `StoreDispatcherEventName.LOGGING_OUT` / `LOGGED_OUT` | `store.status` (`unauthenticated`) |
| `StoreDispatcherEventName.RESOLVING` / `RESOLVED` | `await store.resolve()`, then read `store.status` |
| `StoreDispatcherEventName.REALM_UPDATED` | nothing: the realm is not persisted |
| `ALogin` | `ALoginForm` |
| `LanguageSwitcherDropdown` | `ALanguageSwitcherDropdown` |
| `registerIconCollections()` | a build-time icon scan (`NuxtIconBundle` from `@nuxt/icon/vite`), or `addCollection()` from `@iconify/vue` in your own app |

`@authup/core-http-kit` drops `CookieName.USER`. The store no longer reads or
writes the `realm` cookie, and it no longer sweeps a `user` cookie left by an
older version; that cookie was a session cookie and ends when the browser closes.
`@authup/client-web-kit` no longer depends on `@iconify-json/fa6-solid`,
`@iconify-json/fa6-brands` or `@iconify/vue`.

### Attribute values keep their type

From this release on, a string attribute value (user, role, policy and
identity-provider attributes) keeps its type: `"123"` or `"true"` reads back as
the string it was written as. Values stored earlier are not rewritten and read
back as before, so a numeric- or boolean-looking string written before still
reads as a number or a boolean until it is written again.

`serialize` from `@authup/kit` now writes a string JSON-quoted (`"abc"` instead of
`abc`). `deserialize` reads both forms, so a round trip is unchanged; only code
that reads the stored text directly sees the quotes.

## v1.0.0-beta.67 (was: next release after v1.0.0-beta.66)

### `GET /schemas/:name` moved to `GET /<collection>/@schema`

One entity's query vocabulary is now read under its own collection, next to
the new statistics facet: `GET /users/@schema`, `GET /user-roles/@schema` and
so on, instead of `GET /schemas/user`. `@` marks a reserved segment that can
never be a name or an id. The bulk `GET /schemas` is unchanged, and so are the
response body and `QUERY_SCHEMA_DISCOVERY_ENABLED`. On the typed client,
`client.schema.getOne(name)` is gone: call `client.<entity>.getSchema()`, or
`pickEntityAPI(client, name)?.getSchema?.()` when the name is only known at run
time. The user authenticator has no facet (its collection is nested under a
user); `GET /schemas` still describes it.

Two type-level changes in `@authup/core-http-kit` follow from it. The exported
`SchemaRecordResponse` is gone; `EntitySchemaResponse` has the same shape. And
every entity API interface now declares `getSchema()`, the thirteen with a
statistic also `getStats()`, so code that implements `IUserAPI` and its
siblings by hand (a hand-written fake client, say) adds the two methods.

### `@authup/client-web-kit` peers on `@vuecs/tree`, and the `@vuecs/*` floors rise

The folder pane beside the users and clients tables renders `@vuecs/tree`, so the
kit declares it as a peer dependency (`^1.0.0`) and every other `@vuecs/*` peer
moves up with it; `@vuecs/core` goes from `^3.5.0` to `^3.6.0`. An application
embedding the kit installs the new peer and bumps the set, or the install fails
on peer resolution.

Two integration rules come with it, the ones `VCTable` already follows:

- `VCTree` is **generic**, so it cannot go in an Options-API `components: {}`
  block. Register it globally, `app.use(installTree)` in your bootstrap.
- `@vuecs/tree` ships structural CSS that its theme classes only set variables
  for. `@authup/client-web-components-theme` (then `@authup/client-web-kit-theme`) imports `@vuecs/tree/style.css`, so a
  consumer on that theme is covered. A consumer with its own theme imports it
  itself, otherwise the indentation is gone and every level renders at the
  margin.

Authup's own consoles need no change.

### Users and clients can be filed into per-realm folders

`auth_paths` is a realm-bound folder tree, and `user` and `client` gain a
nullable `pathId`. It is organization only: a folder grants nothing, withholds
nothing, and is not a reach axis. Migration `1789930726252-PathsAndEventAggregates.ts` runs on
both server dialects, applied by the next boot with migrations enabled or by
`authup migration run`. **Existing users and clients come up unfiled**, so
nothing moves on upgrade and no list changes shape.

Two things to review:

- The `PATH_*` permissions auto-provision like every other family, so `admin`
  holds them in every realm and `realm_admin` in its own after the next start.
  The folder collection at `/paths` is gated on them. The `path` **relation**
  is not: a reader who may see a user or a client may see which folder it sits
  in, which is what lets the account console show a person their own folder.
- **A user an identity provider provisions is filed under
  `sources/<provider name>` at first login**, unless an attribute mapping
  targets the folder. This applies to new users only, never to one that
  already exists, and a folder that cannot be created leaves the user unfiled
  rather than failing the login.

### `createdAt` and `updatedAt` are filterable by range

Every collection now accepts `createdAt` and `updatedAt` (`createdAt` alone on
events and session tokens) as filter keys, under the range operators only:
`lt`, `lte`, `gt`, `gte` (`<`, `<=`, `>`, `>=` in the bracket form). No
migration is involved, since the columns were already indexed.

Two things to review:

- **Equality on a timestamp now answers `400`.** `eq`, `ne`, `in` and `nin`
  are refused on these keys, because the database stores them at a different
  precision than the API returns, so an equality could never match.
  `GET /events` was the one collection that already accepted `createdAt`; an
  integration sending `filter[createdAt]=<value>` there got an empty page
  before and gets a `400` now. Use a range instead.
- **A rapiq decode error now carries `issues`.** A `400` for a malformed query
  lists the violations the way a validation `400` does, so a client showing
  the error may now show the specific reason instead of the generic
  "bad request" text.
### Bulk session revokes honour their filter and refuse a bad one

`DELETE /sessions` without a target key (`id`, `sub`, `subKind`, `userId`,
`clientId`, `realmId`) is the self-service "log out my other devices". It now
applies whatever other filter it carries, so
`DELETE /sessions?filter[seenAt]=<2026-09-01T00:00:00.000Z` revokes only your
devices unseen since then. Before, it ignored the filter and revoked every
other session you had. Only those flat keys select the administrative
force-logout; a relation-qualified key such as `filter[user.id]` stays on the
self-service path and can only narrow your own sessions.

Both `DELETE /sessions` and `DELETE /session-tokens` now answer `400` for any
filter they cannot apply as written: an unknown key, a malformed value, an
empty target value such as `filter[userId]=`, or a relation filter your
permissions do not cover. They used to drop such a condition and act on the
rest, which revokes more than was asked. A call that relied on a dropped
condition being ignored must remove it.

### Timestamps are stamped and read in UTC on every host

On PostgreSQL and MySQL, `createdAt` and `updatedAt` are now written and read
in UTC, whatever timezone the database server or the machine running Authup
is set to. Authup pins every database session to UTC (`TimeZone` on
PostgreSQL, `time_zone` on MySQL) and reads the columns back as UTC. The
container image and a database running in UTC see no change.

Before, the two sides only agreed when both clocks did. If the database ran
in UTC but the Authup host did not, the API returned every timestamp shifted
by the host offset; that is fixed without touching stored data. **If the
database itself ran in local time**, rows it stamped before this release hold
local wall-clock values and now read as UTC, shifted by that offset. Rows
written after the upgrade are correct. Check the database's zone before
upgrading:

```sql
-- PostgreSQL
SHOW timezone;
-- MySQL
SELECT @@global.time_zone, @@system_time_zone;
```

If it is not UTC and the historical values matter, convert them **while no
Authup instance is writing**: stop every instance of the old version, run the
conversion, then start the new one. The statements cannot tell a legacy
local-time row from a correct UTC one, so running them after the new version
has written rows (or during a rolling upgrade, where old and new instances
write side by side) shifts the correct rows too. Convert each table and column
once, with the zone the database used:

```sql
-- PostgreSQL
UPDATE auth_events SET created_at = (created_at AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC';
-- MySQL (needs the server's time zone tables loaded)
UPDATE auth_events SET created_at = CONVERT_TZ(created_at, 'Europe/Berlin', '+00:00');
```

If the new version is already running, restrict the conversion to rows
stamped before the first upgraded instance started, giving that moment in UTC,
e.g. `WHERE created_at < '2026-09-23 12:00:00'`. Every row the new version wrote
is at or after it, so none is shifted. On a database east of UTC, legacy rows
from the last offset before the upgrade (two hours for Europe/Berlin in summer)
fall at or after the cutoff too; check those by hand.

Sessions deserve a look even when nothing else does. A session's `createdAt`
is its authentication time, so on a database east of UTC a session created
before the upgrade reads up to the offset in the future. Until that time has
passed, `prompt=login` and `max_age` accept it without a fresh sign-in.
Convert `auth_sessions.created_at` as well, or revoke the sessions created
shortly before the upgrade.

A database setting that contradicts the pin now stops the boot with an error
naming it: a MySQL `timezone` other than UTC, a MySQL `dateStrings` or
`typeCast`, or a PostgreSQL `TimeZone` other than UTC in the driver's startup
`options`. Remove it, since half a pin would shift values instead of fixing
them. A MySQL replication setup is refused the same way for now, since its
per-connection session cannot be pinned yet.

### Replicas no longer race on boot-time migrations

With `MIGRATION_ENABLED` on (the default), replicas that start at the same
time now take a database lock around the migration run: one applies the
pending migrations, the others wait for it and then find nothing pending.
Running `authup migration run` as a one-off step, as the replica guide
describes, keeps working unchanged.

On MySQL the provisioning lock is now scoped to the database rather than to
the server, so two Authup databases on one MySQL server no longer wait for
each other. During a rolling upgrade from an older release, an old and a new
replica do not share the provisioning lock; this matters only if both
provision a database from scratch at the same moment.

### Event statistics are kept as daily rollups

This release adds per-collection statistics (`GET /<collection>/@stats`),
which the admin console's dashboard and the activity boxes above each list
read. A statistic is a rapiq grouped read: the rows to count are the `filter`,
which must carry a lower bound on `createdAt`, the first `group` is
`bucket(createdAt, hour|day|month)`, and `aggregate=count`. See
[GET Statistics](../development/api-examples.md#get-statistics).

For events, day and month counts are answered from a new table,
`auth_event_aggregates`, holding one count per day, realm, scope, event name
and entity type, and no personal data. Migration
`1789930726252-PathsAndEventAggregates.ts` creates it on both server dialects, applied
by the next boot with migrations enabled or by `authup migration run`. A
background task fills it every minute wherever the worker sweeps run (the
`start` process, or `authup start worker` when the API replicas hand them
over), and backfills older days from the events still on disk, seven days
per minute, so a deployment with a long event history needs a few minutes
after the upgrade before a 90-day window is complete.

Rollups outlive the events they count. They are kept forever by default;
`core.eventLogAggregateRetentionDays` (`EVENT_LOG_AGGREGATE_RETENTION_DAYS`)
bounds them in days. Hour buckets always read raw events, so they reach back
only as far as `eventLogRetentionDays`.

Deleting a realm deletes its rollups. The realm's own `created` and `deleted`
entries are counted again as deployment-wide on the days the background task
recomputes (today and yesterday), so the Realms page still reports the
deletion; its entries on older days are not restored.

## v1.0.0-beta.66 (was: next release after v1.0.0-beta.65)

### The consoles gate on `POST /authorization/check` alone

`@authup/client-web-kit`'s store no longer requests `GET /authorization`. It is a browser
client acting as the actor, so it asks the route built for that caller and builds its
permission evaluator from the verdicts.

Two things follow. A console user no longer needs `permission_read` (or `_update` /
`_delete`) for the console's own gating to work, so a grant handed out only for that can
be withdrawn. And gating is now the same upper bound for every user: an administrator
previously got locally evaluated policy trees while everyone else got these verdicts, so
a control that a junction policy will refuse per row can appear enabled where it used to
appear disabled. The server was, and remains, the enforcement point.

One case is worth calling out if you bind `date` or `time` policies. Those are settled when
the console fetches its verdicts, and it keeps that answer for the life of the page, so
gating no longer follows the window: a grant restricted to 08:00 to 16:00 goes on showing
the 15:59 answer until the tab is reloaded or the user signs out and in. An administrator
previously had the policy trees in the browser and got them re-evaluated on every check.
Only the rendering is affected, since the server settles the same policies afresh on every
request and refuses an action taken outside the window either way. Tracked in
[#3618](https://github.com/authup/authup/issues/3618).

`GET /authorization` itself is unchanged, and stays the right route for a resource server
reading the catalog once with its own client credential.

### `POST /authorization/check` no longer requires a login

The route answers verdicts about the caller's own authorization, so a caller with no
identity is now a caller like any other rather than a `401`: it is told which permissions
it may attempt, which is none of the identity-bound ones.

Nothing is disclosed that was not already an answer this route gives. Everything bound to
the built-in `system.default` policy denies without an identity, so a default deployment
answers an anonymous caller an **empty set**. A permission passes only when its whole
policy layer reads no identity (a `date` or `time` window, or no policy at all), which
is a permission anybody may attempt by construction.

No action is required. If you relied on the `401` as a coarse "is anyone signed in"
probe, use `GET /sessions/@me/introspect` or `POST /token/introspect` instead. To reach
the anonymous case deliberately, note that `POST /permissions` binds `system.default` to
every permission it creates: declare the permission in a provisioning file with its own
policies, or delete its `system.default` binding through `DELETE /permission-policies/:id`
afterwards.

`GET /authorization` is unchanged and still gated on `permission_read` /
`permission_update` / `permission_delete`.

### Only a token without a client may authorize an application

`POST /authorize` and `POST /device_authorization/approve` now refuse a bearer that was
issued to a client, with `login_required` (HTTP 400). Only the user at the authorization
server may authorize an application, and the token they hold there carries no client.

Nothing in a normal deployment sends one. The hosted login pages authenticate with a
password grant that names no client, the second-factor completion and the identity-provider
handoff inherit that, and the served consoles start their login by navigating the browser to
`/authorize` rather than posting their own token. HTTP Basic authentication carries no token
and is unaffected, and `POST /device_authorization/lookup` and `/deny` still accept any user
bearer.

Check before upgrading: an integration that obtains a user token with `grant_type=password`
plus its own `client_id` and then posts `/authorize` or approves a device with it. Post those
requests with a token minted without `client_id`, or send the user through the hosted
`/authorize` page. Before this change such a token could obtain an authorization code for a
*different* application and pick up that application's client-owned grants for the user.

One shared-origin deployment can notice this as an extra sign-in prompt: an application that
embeds `@authup/client-web-kit` on the same origin as the hosted auth pages, under a wider
cookie path, writes the session cookies the hosted page reads, so that page can pick up the
application's own token and then asks the visitor to sign in once. That is the same collision
[`cookiePrefix`](../../sdks/javascript/client-web-nuxt/index.md) already exists for. Give the
embedding application its own cookie namespace.

### A user's client-owned grants apply only through that client's tokens

A permission or a role owned by a client (`client_id`) now applies to a user
only through a token issued to that client. Through a token issued to any
other client, the server withholds:

- the user's permissions owned by another client, however they are held,
  directly or through a role (including the ones `admin` and `realm_admin`
  receive when a client-scoped permission is created);
- the user's roles owned by another client, together with the **global**
  permissions those roles carry.

This applies to:

- request authorization, `POST /authorization/check`, and the
  `POST /permissions/:id/check` and `POST /policies/:id/check` routes when they
  check the caller;
- the `permissions` list of `POST /token/introspect`, narrowed by the
  introspected token's own client and never by the caller's;
- the `permissions` list of `GET /sessions/@me/introspect`, narrowed by the
  request's own token;
- delegation: assigning a role or binding a permission through a token issued
  to another client is refused when the actor holds the required grants only
  through the other client.

Requests without a token issued to a client are not narrowed: Basic
authentication, a password grant sent without a client, and the served
console's session cookie.

Check before upgrading:

- An application that exercised a user's grants owned by another client, or an
  administrator binding client-scoped permissions through a downstream
  application's token, now receives `403`. Use a token issued to the owning
  client.
- **Permissions owned by an API client, used through a separate front-end
  client.** A user signs in through the front end, so the token carries the
  front end's client, and the permissions the API client owns are withheld,
  both from requests and from what `POST /token/introspect` reports to the API.
  Own those permissions by the client the users' tokens are issued to, or leave
  them global.
- **The admin console hosted standalone**, and its `vite` dev server, signs in
  through the `admin-console` client, so its tokens are narrowed like any other
  client's. From there, binding another client's permissions or assigning its
  roles answers `403`. Do that work through the console served at
  `<publicUrl>/console/admin`, or with Basic authentication. Do not make the
  grant global to get around it: that lifts the restriction for every
  application.

### The introspection `permissions` list is one entry per grant

`permissions` on `POST /token/introspect` and `GET /sessions/@me/introspect` used to
carry one entry per permission, deduplicated by name, realm and client. It now carries
one entry per **grant**, so a name repeats when the identity holds it through several
junction rows, and each entry says what that grant is:

```jsonc
{
  "name": "user_update",
  "realm_id": null,
  "client_id": null,
  "realm_scope": "ownOrNull",   // the grant's own realm reach
  "policies": ["4f0e...", ...]  // ids of its junction policy trees
}
```

The ids pair with the trees `GET /authorization` serves, which is what lets a consumer
rebuild the server's decision with `createAuthorizationEvaluator` from `@authup/access`
instead of gating on names alone. A grant whose tree that catalog cannot carry is
dropped from the list, since the server fails such a grant closed itself.

Check before upgrading:

- A consumer that read the list as a **set of names** is unaffected: looking a name up
  still answers the same question.
- A consumer that counted it, or built a map keyed by `name` and expected one entry per
  key, now sees a different number. Deduplicate on the client, or read `realm_scope` and
  `policies` and evaluate the grants properly.
- The declared `policy` field is gone, replaced by `policies`. No release ever populated
  it -- the builder never set it -- so nothing was reading a value.

`realm_id` is now explicitly nullable in the published type, matching what the server has
always sent for a global permission.

### Role, scope, permission and policy reads are realm-gated

Both read paths of the four global-capable entities now apply the `realmScope` of
the grant the caller holds. On `GET /roles`, `/scopes`, `/permissions` and
`/policies` that means:

- `own` (the junction default): the caller's own realm only, and **not** the
  global (`realmId: null`) rows, since `own` excludes null by construction
- `ownOrNull` (the reach the built-in `realm_admin` holds): the caller's own
  realm plus the global rows
- `any` (the built-in `admin`): every realm, unchanged

Totals and pagination stay exact, and the matching `GET /<entity>/<id>` refuses a
row outside the grant's reach with `403`. Previously both paths returned every
realm's rows to any caller holding the read permission, whatever its reach. The
`/policies/:id/expanded` read follows `getOne`.

The change matters most for `policies`: that list carries each policy's
configuration (an attribute query tree, an attribute-name denylist), so it was
exposing one tenant's access-control rules to another tenant's administrator.

Two consequences to check before upgrading:

- **The `own` case above is the one that bites.** Every built-in permission, both
  built-in roles, the `global` and `openid` scopes and the system policies carry
  `realmId: null`, so an operator role you created through the API, which took
  the `own` default, now sees none of them and its Permissions, Roles, Scopes and
  Policies pages render empty. Set those grants to `ownOrNull` to restore the
  global catalogue: `POST /role-permissions` / `/user-permissions` /
  `/client-permissions` with `realmScope: "ownOrNull"`. The built-in `admin` and
  `realm_admin` roles are unaffected.
- **An integration that enumerated other realms' rows through these endpoints
  stops seeing them.** Give it a grant at `any` reach, or query each realm with
  a credential issued in it.

The admin console needs no change: its four list pages already scope to the
active realm plus the global rows.

### Checking another subject's permissions requires `permission_check`

`POST /permissions/:id/check` and `POST /policies/:id/check` read who to check
for from the `identity` in the request body:

- **Without `identity`** the check is about the caller, under the same scope
  rule as every other route. A bearer whose token lacks the `global` scope is
  evaluated without an identity, so a permission or policy that needs one
  answers `status: "error"`.
- **With `identity: null`** the check runs without any identity.
- **With an identity** the check runs for that identity, as sent. Naming the
  caller's own identity needs nothing more. Naming anyone else requires the new
  `permission_check` permission, and the grant's realm scope must reach the
  realm the subject is stored in (a `realmId` in the body does not count). The
  subject must be named as `{ type: 'user' | 'client', id: <UUID> }`, since
  names repeat across realms. A caller without the grant is refused with `403`,
  an unknown subject with `404`, and a malformed `identity` with `400`. A token
  without `global` needs the grant even for its own identity. Previously any
  authenticated caller could name any identity, and since the permission-binding
  policy loads the grants of the identity it is handed, read another user's or
  client's authorization in any realm.

A realm- or client-scoped permission is now evaluated as itself; before, the
check used a global permission of the same name, or answered that none exists.

The built-in `admin` role holds `permission_check` in every realm and
`realm_admin` in its own after the next start, like every provisioned
permission. An integration that checks on behalf of other subjects needs a
grant of `permission_check` for its credential.

### The device authorization grant is available, opt-in per client

`POST /device_authorization` and `grant_type=urn:ietf:params:oauth:grant-type:device_code`
at `/token` implement RFC 8628, with the verification page at
`<publicUrl>/device` (see
[Device Authorization Grant](../development/api-oauth2.md#_8-device-authorization-grant-rfc-8628)).
Nothing is enabled by the upgrade: a client uses the grant only while the URN is
listed in its `grantTypes`, and a `null` `grantTypes`, which allows every
other grant, does not enable this one. Review which clients should list it.

The realm discovery document carries `device_authorization_endpoint` and
`grant_types_supported` (the five grants Authup implements), and
`mtls_endpoint_aliases` carries the device endpoint when `mtlsPublicUrl` is
set. Four codes join `ErrorCode`: `authorization_pending`, `slow_down` and
`device_code_expired` on the poll (each with the matching RFC 8628 `error`,
`expired_token` for the last) and `device_verification_throttled` (`429`) on
the verification page. A consumer switching exhaustively over the enum, or a
translation catalog keyed by it, needs the four entries.

The render contract of `@authup/client-auth-console` is version `5`. Version
4 renders the `/device` page, and version 5 has that page complete a login
through an identity provider: the payload carries
`federatedLogin: { providerId }`, which the page redeems the way `/authorize`
does and then returns to the code step. A substituted auth console package
(`AUTH_CONSOLE_PATH`) built against an older version is refused at boot;
rebuild it against the current contract. A split deployment needs no new proxy rule:
`/device` and `/device_authorization` sit outside `/console` and land on the
API set, and `/console/auth/device` follows the console rule (see
[Console Replicas](./console-replicas.md#routing)).

## v1.0.0-beta.65 (was: next release after v1.0.0-beta.64)

### Identity-provider secrets are encrypted at rest

The OAuth2/OIDC `clientSecret` and the LDAP bind `password` of an identity
provider are stored as cipher blobs under the provider realm's encryption key,
the automatically generated per-realm key that already protects MFA seeds and
client secrets in encrypted mode. Nothing changes on the API: a reader whose
permissions cover the provider (`GET /identity-providers/:id`) gets the
plaintext back, the login and link flows present it to the upstream as before,
and the admin console's edit form is unaffected.

A provider saved before this release keeps its plaintext until it is next
saved; the value is encrypted on that save, whether the secret changed or not.
To finish the migration, open and save each OAuth2, OIDC and LDAP provider
once, or update it through the API.

The secret is tied to the key's lifecycle: while the realm's encryption key is
disabled, a login through the provider fails (the secret is not recoverable),
and `DELETE /keys/:id` answers `409` while provider secrets reference the key,
as it already does for client secrets and MFA seeds; `force` destroys them and
the providers need a new secret. Set `secretsEncryptionKey`
(`SECRETS_ENCRYPTION_KEY`) so the realm key itself is wrapped at rest.

### A hashed client secret is read-gated like a plaintext one

A reader projecting `secret` (`?fields=+secret` on `/clients`, or
`fields[client]` on the client-permission, client-role and client-scope
collections) used to receive the bcrypt hash of every client that passed the
read pre-gate, foreign realms included. In v1.0.0-beta.64 only a plaintext value
(both flags `false`) was gated per row; the encrypted mode, new in this release,
is gated from the start. A hash of an admin-chosen secret is offline-crackable
and no reader needs another realm's, so a hashed value now takes that same
gate: it is projected on the reader's own client row and on rows
the reader's permissions cover, and redacted elsewhere. `GET /clients/:id`
with `?fields=+secret` answers `403` for a foreign hashed row, as it already did
for a foreign plaintext one. A `realm_admin` listing clients with the field
projected sees the change; an `admin` does not.

### Global permissions, roles, scopes and policies are unique by name

The unique key of `auth_permissions`, `auth_roles`, `auth_scopes` and
`auth_policies` contains a nullable column (`realm_id`, plus `client_id` on the
first two), and every database treats NULLs as distinct in a unique index, so the
key never refused a second row whose tuple holds a NULL: two global rows with one
name, and on permissions and roles two realm-scoped rows with one name and no
client. Migration `1788782400000-WidenClientSecretAndGlobalUniqueness` adds one unique index per
table over the same columns with the NULLs coalesced, on MySQL and PostgreSQL,
applied by the next boot with migrations enabled or by `authup migration run`.
SQLite keeps the previous behaviour: it never runs migrations, and one database
file per container leaves no second replica to race.

**Action required only if your deployment already holds duplicate rows.** The API
has always refused them and the boot is serialised across replicas from
v1.0.0-beta.65 on, so the realistic source is a multi-replica first boot on an
earlier release, which produced global duplicates. The migration checks every
table for a repeated `(name, client_id, realm_id)` or `(name, realm_id)` tuple,
NULLs included, and aborts naming the affected tables instead of failing on the
index. Find the groups:

```sql
SELECT name, client_id, realm_id, COUNT(*) FROM auth_permissions GROUP BY name, client_id, realm_id HAVING COUNT(*) > 1;
SELECT name, client_id, realm_id, COUNT(*) FROM auth_roles       GROUP BY name, client_id, realm_id HAVING COUNT(*) > 1;
SELECT name, realm_id, COUNT(*)            FROM auth_scopes      GROUP BY name, realm_id            HAVING COUNT(*) > 1;
SELECT name, realm_id, COUNT(*)            FROM auth_policies    GROUP BY name, realm_id            HAVING COUNT(*) > 1;
```

For each group keep one row (the oldest `created_at` is the usual choice), move
every reference onto it, then delete the others. A permission is referenced by
`permission_id` in `auth_role_permissions`, `auth_user_permissions`,
`auth_client_permissions`, `auth_identity_provider_permission_mappings` and
`auth_permission_policies`. A role by `role_id` in `auth_user_roles`,
`auth_client_roles`, `auth_role_permissions`, `auth_role_attributes` and
`auth_identity_provider_role_mappings`. A scope by `scope_id` in
`auth_client_scopes`. A policy by `policy_id` in `auth_permission_policies`,
`auth_policy_attributes`, `auth_role_permissions`, `auth_user_permissions` and
`auth_client_permissions`, by `auth_clients.access_policy_id`, by
`auth_policies.parent_id`, and by the `auth_policy_tree` closure table.

Re-point a reference with `UPDATE <table> SET <column> = '<survivor id>' WHERE <column> = '<loser id>'`.
A junction row that then duplicates one that the survivor already holds is refused
by that table's own unique key; delete that row instead.
Do the re-pointing before deleting a loser: every junction cascades on delete, so
deleting a row that still holds references drops them silently.

### Client secrets rotate through `POST /clients/:id/secret`

`secretHashed` and `secretEncrypted` are create-time properties now. An update
(`POST /clients/:id`, or `PUT /clients/:id` on an existing row) ignores both
flags; before, flipping `secretHashed` on a plaintext client marked the
plaintext as hashed and the client stopped authenticating. The storage mode
changes only through the new endpoint, together with a new secret.
`ClientUpdatePayload` in `@authup/core-http-kit` no longer carries the two
flags, so a caller spelling them on an update fails its type check. Drop them.

An update carrying `secret` on a hashed client answers `400` naming the
endpoint; it used to hash and store the value. Use `POST /clients/:id/secret`
(`client.client.rotateSecret(id, { secret?, mode? })` in the SDK). It answers
the record plus the plaintext once under `meta.secret`, accepts `@me` for a
client rotating its own secret under `client_self_manage`, and records a
`clientSecretRotated` event. A plain client still takes `secret` on update.
See [Client Secrets](../development/api-oauth2.md#client-secrets).

Encrypted storage ships in the same release. `secretEncrypted: true` on
create, `mode: 'encrypted'` on the endpoint and `secretEncrypted: true` in a
provisioning file store the secret as a cipher blob under the client realm's
encryption key, the key that already protects MFA seeds, and a reader whose
permissions cover the client gets the plaintext back on a read that projects
the field (`?fields=+secret`). Before,
the flag encrypted nothing. A row that carries it from an earlier release
still holds a plaintext: it keeps authenticating, it is read-gated like any
plaintext now instead of being projected to every reader that passed the read
pre-gate, and its next rotation without a `mode` stores the new secret
encrypted. Declaring `secretHashed` and `secretEncrypted` together answers
`400`.

`auth_clients.secret` is widened from 256 to 512 characters by the migration
`1788782400000-WidenClientSecretAndGlobalUniqueness`, applied by the next boot with migrations
enabled or by `authup migration run`. It is written by hand on both dialects
so the values survive; a generated migration would have dropped the column.
Reverting it fails while a client holds an encrypted secret (a value longer
than 256 characters): rotate such clients to `plain` or `hashed` first.

An encrypted secret depends on its realm's encryption key. `DELETE /keys/:id`
on such a key now answers `409` while client secrets reference it, as it did
for MFA seeds, and `force` destroys them: those clients stop authenticating
until rotated. Disabling the key has the same effect and is reversible. Set
`SECRETS_ENCRYPTION_KEY` in production so the key material is wrapped at rest
(see [configuration](configuration-server-core.md)).

Two smaller changes in the same area. A secret submitted on create or to the
endpoint that happens to look like a bcrypt hash is hashed like any other
value; it used to be stored as given and could never verify. And a
provisioning file that declares `secretHashed: true` with a plaintext now
stores the hash, while a bcrypt value in the file is kept verbatim.

### A substituted auth console package is verified at boot again

With a built bundle in place, `authup start` / `authup start console auth`
refuse to start when the bundle's `CONTRACT_VERSION` (missing = 1) is not
the version this release requires (5), naming the entry and both versions.
v1.0.0-beta.64 shipped without the check and rendered such a bundle. Rebuild
the substituted package against the current `@authup/client-auth-console`
contract. A missing bundle still answers the actionable per-request error
rather than failing the boot.

### `authup migration generate` is refused

The `authup` binary's `migration` command accepts `run`, `revert` and `status`.
`generate` is a repository development tool: it drops and recreates the local
compose databases and writes the emitted files into the checkout, so outside a
checkout it could only destroy a localhost database and produce nothing usable.
It now answers `Unknown migration operation "generate". Expected one of:
revert, status, run.` before touching anything. The development route is
unchanged: `npm run cli -w apps/server-core -- migration generate`.

### The console services validate their configuration at boot

`resolveConfig` and `readConfigFromEnv` of `@authup/server-admin-console`,
`@authup/server-account-console` and `@authup/server-auth-console` now run the
document schema over the input before layering the defaults, so a value the
schema rejects (a non-boolean `theme.fragmentsEnabled`, a `port` that is not a
number) fails `authup start`, `authup start console` and the per-console bin
with the offending path instead of reaching the listener as written. Only
`authup config validate` caught those keys before. Validation is asynchronous,
so both functions return a `Promise` now; the `authup` CLI awaits them, and an
embedder calling either directly needs an `await`.

## v1.0.0-beta.64

### `auth_clients.scope` and `auth_clients.root_url` are dropped

Both columns are gone, and the migration removes them together with their
data. `scope` was a text copy of the client's scope list that nothing has read
since #3354: the authorization endpoint grants a client exactly the scopes
bound in `auth_client_scopes`, so a value in the column never granted
anything (and writing the column alone was the trap #3347 closed). `rootUrl`
was stored and never resolved against anything. Values set through the API or
a provisioning file are lost.

**Action required only if you set either.** Export them before upgrading if
you want to keep them:

```sql
SELECT id, name, realm_id, scope, root_url
FROM auth_clients
WHERE scope IS NOT NULL OR root_url IS NOT NULL;
```

A scope list that was meant to grant something belongs in the client's scope
bindings (`POST /client-scopes`, or `globalScopes` / `realmScopes` on the
client in a provisioning file). A provisioning file that still declares
`scope` or `rootUrl` on a client keeps loading: the validator strips keys it
does not mount, so the values are ignored silently rather than rejected. A
request body carrying them is stripped the same way.

`baseUrl` is the surviving link field and now has a consumer: the account
console's Applications page renders each consented application's name as a
link to it when the value is an `http(s)` URL.

### User and client updates take a row lock on MySQL and PostgreSQL

`POST /users/:id`, `PUT /users/:id` and the client equivalents now perform
their write inside a database transaction that locks the row
(`SELECT ... FOR UPDATE`); validation and authorization run before it, outside
the transaction. Two concurrent updates of one row used to interleave:
each read the row, merged its own fields and saved the whole thing, so the
second save silently restored what the first had changed. The reported case
was a display-name edit racing an email change and undoing the
`email_verified` reset; a deactivation racing any other edit could be undone
the same way. A field the request echoes back with the value it had read is
not written either, so a console form saved with a stale `active: true` no
longer undoes a deactivation that landed in between.

No action required. Concurrent updates of one user or client now serialize,
so the second waits for the first instead of overwriting it. SQLite is
unchanged: it has no row lock, so two updates still interleave there, which
is one more reason it is not a production database. Registration, password
recovery and the writes a federated login makes to its user are not covered.

### Back-channel logout

Authup implements OpenID Connect Back-Channel Logout 1.0. A client gains a
nullable `backchannelLogoutUri` (`auth_clients.backchannel_logout_uri`, added
by the migration; `null` on every existing row, and the provisioned system
clients leave it null). Set it to one absolute `http(s)` URL (no wildcard, no
list) and Authup POSTs a `logout_token` there whenever a session the client
received tokens for is revoked: `DELETE /sessions/:id`, `DELETE /sessions`,
`/logout` with a verified `id_token_hint`, and the refresh-token replay
reaction. An expiring session sends nothing.

Discovery advertises `backchannel_logout_supported` and
`backchannel_logout_session_supported`. The token carries `kind: logout_token`,
a new value in the `kind` vocabulary next to `access_token`, `refresh_token`,
`id_token` and `mfa_token`; no Authup endpoint accepts it as a bearer, and a
consumer switching on `kind` only ever sees it at its own back-channel
endpoint. Delivery is best effort: an application that is down or answers a
non-2xx status is logged on the server and the logout succeeds regardless.
See the [OAuth2 guide](../development/api-oauth2.md#7-back-channel-logout).

No action required unless you want the push.

### Security fix: a revoked session no longer answers from the cache

Revoking a session (`DELETE /sessions/:id`, `DELETE /sessions`, `/logout`
with a verified `id_token_hint`, the refresh-token replay reaction) removed
the row but left the session's cache entry in place, because the cache key
was read from the entity after the ORM had already cleared its id. Authup's
own API resolves the bearer's session through that cache, so an access token
of a revoked session kept working against it until the token expired (15
minutes by default). Refresh was unaffected: the token rows die with the row.
The entry is now dropped with the row and the very next request answers 401.

No action required.

### `start` takes a role, and `COMPONENTS_ENABLED` is now `WORKER_ENABLED`

`start` is the one listener command, and the role is its positional argument:

| Command | Runs |
|---|---|
| `authup start` | the API and every enabled console on one listener (unchanged) |
| `authup start core` | the API and the IdP alone, mounting no console |
| `authup start worker` | the background sweeps alone: a health listener only, no migrations |
| `authup start console [admin\|account\|auth]` | one console service, or every enabled one, each on its own port |

There is no `worker` or `core` subcommand, no top-level `console` subcommand
and no `--worker` flag. None of them was ever released: all four existed
between two betas and were renamed inside that window. A mis-typed role is
refused before anything boots: `authup start server.core` (an unknown role),
`authup start core admin` (a name after a role that takes none),
`authup start console web` (an unknown console). `authup start --worker` is
refused with a message naming `authup start worker`, rather than parsed as a
flag nobody reads and booting the full API in a worker pod.

**Action required** for anything that runs `server/core worker`,
`authup-server worker` or `authup worker`: a Compose `command`, a Kubernetes
`Deployment`, a systemd unit. Each fails at start with an unknown-command
error rather than degrading quietly, so a stale worker stops sweeping. The
replacement is `authup start worker`; in a container, `start worker`.

The key moved with it. `core.componentsEnabled` (env `COMPONENTS_ENABLED`) is
now `core.worker.enabled` (env `WORKER_ENABLED`).
Rename it wherever an API replica set it to `false`. An old
`COMPONENTS_ENABLED=false` is ignored, so those replicas run the sweeps
alongside the worker again. The sweeps are batch-safe, so that is harmless,
but it happens N times over. A stale `componentsEnabled:` key in `authup.yml`
is reported by `authup config validate` as a path nothing reads.

**The key now reads in both modes.** Worker mode refuses to boot while
`core.worker.enabled` is false, naming the key in the error, where the old
worker role ignored it. A worker that reads the API replicas'
`WORKER_ENABLED=false` therefore stops starting. Give that process
`WORKER_ENABLED=true` in its own environment.

### The container command is the CLI's own argument list

The image runs the `authup` CLI, and the container command reaches it as it
stands: `docker run authup/authup start`, a Compose `command: start worker`,
a Kubernetes `args: [migration, run]`. The image's default command is `start`.

The `server/core` prefix is **deprecated**. It selected a binary while the
image carried several, and there is one now. It is still accepted for the rest
of the 1.0.0-beta line, with a one-line notice on stderr, and it is removed in
v1.0.0, where `server/core start` fails as an unknown command. Drop the prefix
wherever a Compose file, a Helm values file or a `docker run` line names it.

`client/admin-console start` no longer prints a retirement notice of its own.
It is an unknown command to the CLI, which prints its usage and exits `1`, the
same exit code as before. An empty command exits `1` with the usage as well,
where it used to exit `1` silently.

**`PORT` and `HOST` are honored inside the container.** The entrypoint used to
force `HOST=0.0.0.0` and `PORT=3000` onto every command, which is why the
Docker guide warned that `PORT` was ignored. They are image defaults now
(`ENV HOST=0.0.0.0`, `ENV PORT=3000`), so `-e PORT=4000` moves the listener
and the built-in `HEALTHCHECK` probes the port `PORT` names. `EXPOSE 3000` is
metadata; publish whichever port you set.

### `email_verified` is a real column, and every existing user starts unverified

The OIDC `email_verified` claim was mapped onto `auth_users.active`, the account
enable flag, which says nothing about the address. It was wrong in both
directions: registration sets `active` outright when `EMAIL_VERIFICATION_ENABLED`
is off (the default), and a federated or provisioned user is created active with
a synthesized `<name>@example.com`, so authup asserted a verified address that
had never received anything; conversely, deactivating a user who *had* completed
activation flipped the claim back to false.

It now has its own column, `auth_users.email_verified`, set by the activation
round-trip. The migration backfills **false for every existing row**, including
users who genuinely activated: `activate_hash` is null both after a completed
activation and for a user who was never asked to verify, so no existing row can
be proven verified.

**Action required if a relying party reads the claim.** Anything gating on
`email_verified: true` (account linking by email address is the usual case)
stops matching until the addresses are verified again, or vouched for. The field
is admin-settable (`POST /users/:id` with `{"emailVerified": true}`; the update verb
authup serves is POST, not PATCH; and a
switch in the admin console's user form), so an operator can restore it for
addresses they trust. It is on the `system.user-names-self-manage` denylist, so a
user cannot set it on themselves, and it is cleared automatically when a user's
email address changes.

If you were relying on the old behaviour to mean anything, note that it did not:
on a default deployment it read `true` for every self-registered user.

### The introspection response omits a claim instead of answering `null`

`POST /token/introspect`, `GET /sessions/@me/introspect` and every id_token
mapped nullable user columns straight onto OIDC claims, so a user without a
display name answered `nickname: null`. OIDC models an unavailable claim as an
omitted key, so those claims are now absent rather than null. A consumer testing
`payload.nickname === null` should test for absence (`== null` covers both).

The claims are also declared on `OAuth2TokenIntrospectionResponse` now
(`OpenIDClaims` in `@authup/specs`), so a TypeScript consumer reading `email`,
`nickname`, `preferred_username`, `given_name`, `family_name` or `updated_at`
gets a real type instead of `any`.

### The configuration file is `authup.yml`

The `.conf` file family is retired. One file is discovered now, `authup.yml` (or
`.yaml`, `.json`, `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`), in the working directory
or under `--configDirectory`. `--configFile` still names one or more explicit
files.

`authup.conf` and `authup.server.core.conf` are **not read any more**. A stray
one left in the discovery directory is not an error: the server logs one
warning at startup and boots on its defaults. Naming one explicitly with
`--configFile` is refused outright, because it would load and then silently
drop every key that moved out of the `server.core` section, leaving the
service on a derived issuer and an empty database while the rest of the file
applied.

Keys moved as well. Everything a service reads lives in that service's own
section (`core` for server-core), and the deployment-wide options moved
up to the top level:

| Was | Is |
|---|---|
| `server.core.publicUrl` | `publicUrl` |
| `server.core.db` | `db` |
| `server.core.redis` | `redis` |
| `server.core.smtp` | `smtp` |
| `server.core.trustedOrigins` | `trustedOrigins` |
| `server.core.themeDirectoryPath` | `theme.directoryPath` |
| `server.core.themeFragmentsEnabled` | `theme.fragmentsEnabled` |
| `server.core.adminConsoleEnabled` | `adminConsole.enabled` |
| `server.core.adminConsolePath` | `adminConsole.path` |
| `server.core.accountConsoleEnabled` | `accountConsole.enabled` |
| `server.core.accountConsolePath` | `accountConsole.path` |
| `server.core.authConsolePath` | `authConsole.path` |

`env` and `rootPath` are top-level too. Every other option keeps its name under
`core`.

The shared-section walk is gone with the file family. `db`, `redis` and `smtp`
used to be looked up at the top level, under `server.*` and under `server.core.*`,
with the most specific declaration winning. Each has exactly one place now, the
top level.

**Action required** for a deployment that uses a configuration file. Rewrite it as
`authup.yml` per the table above; see [Configuration](./configuration.md) for the
document layout. `authup config validate` reads the file and the environment and
reports what does not hold, a key left at its old location included, so a
rewrite can be checked before it is deployed; `authup config schema` prints the
JSON Schema your editor can validate against while you type.

**No action** for a deployment configured through the environment. No environment
variable name changed, so a `docker run -e`, a Compose `environment:` block, a Helm
values file and a `.env` are all unaffected.

### `authup` is the operator binary, and it runs the server in process

The `authup-server` binary is retired. The `@authup/server-core` package ships
no binary at all now; the `authup` package (`npm install authup`) carries the
operator commands and runs the server **inside its own process**, where it used
to start it as a child and supervise it. (Each console service ships an
`authup-<name>-console` binary as well, for a deployment that runs one console
without the CLI; see the console entries below.)

| Was | Is |
|---|---|
| `authup-server start` | `authup start` |
| `authup-server worker` | `authup start worker` |
| `authup-server migration run` | `authup migration run` |
| `authup-server healthcheck` | `authup healthcheck` |

**Containers** run the `authup` CLI underneath, and the container command is
its argument list: `start`, `start worker`, `migration run`. The `server/core`
prefix a Compose file, a Helm values file or a `docker run` line may still
carry is deprecated; see the container entry above for its schedule.

**Action required** for anything that invoked the binary by name: a systemd
unit, a PM2 config, a Procfile, a CI step or an `npm` script naming
`authup-server`. Install the `authup` package and use the commands in the
table. The worker role is on this path as well: `authup start worker`
replaces `authup-server worker` (see the entry above).

**`PORT` and `HOST` now follow the normal precedence.** The supervisor always
forced them onto the child, taking the value from the `server.core` section of
the configuration file (or the defaults) and overriding whatever the
environment said. They are ordinary options again, so the
[layering](./configuration.md#layers-precedence) applies: an environment
variable beats the configuration file. That is what a PaaS injecting `PORT`
expects, and it is what every other option already did.

**Action required** for a deployment that set `PORT` or `HOST` in the
environment while ALSO naming `server.core.port` / `server.core.host` in the
configuration file, and relied on the file winning. The two now disagree in
the other direction. Drop one of them.

**Package selectors are gone.** `authup start server.core` and
`authup start client.admin-console` are refused as an unknown role: the one
positional `start` takes names a role (`core`, `worker`, `console`), never a
package. A `client.admin-console` section in the configuration
file is not read (it printed a deprecation warning before). Remove both.

Two smaller things need no action. `authup migration run` finds its migration
files wherever it is started from, so on a normal install the working directory
no longer has to be the installed server package. And signal handling reaches
the server directly instead of being forwarded: `SIGINT`/`SIGTERM` tear the
application down and exit with its outcome, a second signal exits immediately,
and a teardown outlasting 10 seconds is forced.

### The default HTTP port is 3000

`core.port` defaults to `3000` instead of `3001`. This aligns the
default with what the container has always done: every published compose file
maps `3001:3000`, so the process inside has listened on 3000 all along and
only the host-side port was 3001.

**No action** for a Docker deployment, whose port mapping is unchanged, or for
any deployment that names `core.port` (or `PORT`) explicitly.

**Action required** for a bare-metal deployment that relied on the default and
hard-codes `3001` anywhere a client reaches: a reverse proxy upstream, a
`publicUrl`, a health check. Either set `core.port: 3001` to keep the
old address, or move those references to 3000.

### The consoles are their own services

`server-core` serves no console any more. Each console is a service package of
its own (`@authup/server-auth-console` for the hosted login, consent, register,
activate and password pages, plus `@authup/server-admin-console` and
`@authup/server-account-console`), and `server-core` is the protocol surface
and the management API. What it keeps under `/console` is two routes per static
console, `GET /console/<name>/login/start` and `GET /console/<name>/callback`:
they are the cookie-mode sign-in, and the pending-login cookie has to be issued
by the origin that reads it back. The six hosted page GETs answer a redirect to
the auth console, carrying the request's own query.

`start` gained two roles for it:

| Command | Runs |
|---|---|
| `authup start` (unchanged default) | the API and every enabled console on one listener |
| `authup start core` | the API and the IdP alone, mounting no console |
| `authup start console [admin\|account\|auth]` | one console service, or every enabled one, each on its own port (`3020` auth, `3021` admin, `3022` account) |

**No action** for a deployment running `authup start`: the process, the
port, the paths and the container command are all unchanged, and the consoles
now run as separate services inside it.

**Action required** for:

- **A split deployment.** The flag-only recipe (both sets running `start` with
  the console flags inverted) no longer produces the intended split, and the
  flags must now stay `true` on both sets. Use `start core` and `start console` instead;
  [Console Replicas](./console-replicas.md) is rewritten around them, including
  the two sign-in paths that must keep reaching the API set.
- **A themed deployment.** `theme.directoryPath` and `theme.fragmentsEnabled`
  are read by the console services now. In one container nothing changes; in a
  split one, mount the theme directory into the console containers.
- **A substituted console.** `<name>Console.path` moved to the console
  services with the serving. Setting it on an API-only process does nothing.
  The auth console is themed as well since this release, which is what closes
  the one window in which the hosted auth pages rendered unthemed.

**New options**, all per console: `url` (`*_CONSOLE_URL`, where the console is
published; the path may differ from `publicUrl`, the origin may not), `port`
(`*_CONSOLE_PORT`) and `host` (`*_CONSOLE_HOST`, inheriting the deployment-wide
`HOST`). Each console service also ships a binary of its own
(`authup-auth-console`, `authup-admin-console`, `authup-account-console`) for a
deployment that runs a console without the CLI; `authup start console` is
the supported route.

**Sub-path deployments.** A console url carries the path prefix authup is
published under, and the mount subtracts it, so a prefix-stripping proxy
reaches the consoles the same way it reaches the API. A console url outside
that prefix is refused at startup rather than mounted where no request can
arrive.

### A console derives its own configuration, and refuses a foreign origin

Every value a console service used to be handed by the CLI is now computed
from the document by the console itself: the issuer (`publicUrl`, derived from
`core.host` and `core.port` when the document names none), the
canonicalized `trustedOrigins`, its own url, and every path resolved against
`rootPath`. One `authup.yml` therefore means the same thing whether a console
is started by `authup start`, by `authup start console`, or by its own
`authup-<name>-console` binary.

**Action required** for a deployment that starts a console through its own
binary AND publishes it on a domain other than `publicUrl`'s. That
configuration used to boot and half-work; it now refuses to start, with the
key and both urls named. It was already refused when the console was started
through the CLI, so only the standalone binary changes behaviour. A console
under a PATH of its own is unaffected and remains fully supported.

**No action** otherwise. Two things stop being errors: a console started
standalone without `PUBLIC_URL` now derives one instead of refusing to start,
and a scheme-less `trustedOrigins` entry (`hub.local`) now expands to both its
http and its https origin for the console as well, where it previously
expanded only for server-core. If you added a redundant explicit origin to
work around that, it stays harmless.

### The consoles moved under `/console`

Every console `server-core` serves now lives under one `/console` prefix on
the IdP origin:

| Surface | Was | Is |
|---|---|---|
| Admin console | `<publicUrl>/admin` (unreleased, see the next entry) | `<publicUrl>/console/admin` |
| Account console | `<publicUrl>/account` | `<publicUrl>/console/account` |
| Auth console assets (the scripts and styles behind `/authorize`, `/logout`, `/register`, ...) | `<publicUrl>/public/` | `<publicUrl>/console/auth/assets/` |

The auth page URLs (`/authorize`, `/logout`, `/register`, `/activate`,
`/password-forgot`, `/password-reset`) and every API route are unchanged.
They are the protocol surface (`authorization_endpoint`,
`end_session_endpoint`, the mail deep links) and stay at the root; a `GET` on
one of them now redirects to the auth console at `/console/auth`, which
renders it (see the next entries). `/console` itself serves nothing.

**Action required.**

- **Rebuild and redeploy every console together with the server.** The base
  path is baked into each bundle's `index.html`, and the server mounts the
  assets under the new path only. A `@authup/client-admin-console` or
  `@authup/client-account-console` dist built for the old base is served
  without any error and renders a blank console: the shell keeps its old
  `src="/admin/assets/..."` hrefs, which nothing answers any more. The
  published packages and the Docker image of this release carry matching
  bundles; a package you substitute (`ADMIN_CONSOLE_PATH`,
  `ACCOUNT_CONSOLE_PATH`, `AUTH_CONSOLE_PATH`) has to be rebuilt with the new
  vite base (`/console/admin/`, `/console/account/`, `/console/auth/`).
- **Links, bookmarks and proxy rules** naming `/account`, `/admin` or
  `/public` must name the new paths. That includes the sign-in routes
  (`/console/account/login/start`, `/console/account/callback` and the admin
  pair) and every page below a console (`/console/account/authenticators`,
  ...). Update the "Manage account" link your own applications render.
- **No redirect is served for the old paths.** `/account/**`, `/admin/**` and
  `/public/**` answer `404`.
- **`@authup/client-web-kit` and the server must be on the same release.** The
  kit's `buildConsoleLoginURL` now emits
  `<baseURL>/console/<console>/login/start`, a path of its own: the bare
  `/console/<console>/login` is the console's own login PAGE, served by the
  console service.
  A newer kit against an older server kicks to a route that does not exist,
  and an older kit (or an older standalone-hosted console bundle) against
  this server does the same the other way round; a `404` on a top-level
  navigation is unrecoverable.
- **Standalone hosting**: the default `basePath` a console assumes is now
  `/console/admin` and `/console/account`. A host may serve the bundle under
  any other base by injecting `basePath` (see [Admin
  Console](./configuration-client-admin-console.md#standalone-hosting) and
  [Account Console](./account-console.md#standalone-hosting)); the
  same-origin API derivation strips the full two-segment default.

One prefix is what makes serving the consoles from their own replica set a
single proxy rule; see [Console Replicas](./console-replicas.md).

Also in this release, `ACCOUNT_CONSOLE_ENABLED=false` applies to the account
console's sign-in routes as well: `GET /console/account/login/start` and
`GET /console/account/callback` answer `404` instead of starting a login, the
way the admin console's routes did already. Before, a disabled account console
still minted a pending login and a session cookie on a direct hit. No action
needed.

### The admin console is no longer a Nuxt server

The admin console is a static single-page bundle, served at
`<publicUrl>/console/admin` the way the account console is served at
`<publicUrl>/console/account` (the `/console` prefix is the entry above). A
default deployment still runs one container: `authup start` runs the API and
every console on one listener (see the next entry for what serves what).

**Action required.**

- **Docker / Compose**: remove the `client/admin-console` service. The
  entrypoint no longer starts it: `client/admin-console start` is an unknown
  command to the CLI, which prints its usage and exits `1`, so a stale
  service fails loudly instead of reporting a healthy run having started
  nothing. The remaining container serves the console.
- **Helm**: the chart in the `authup/helm` repository still deploys an admin
  console workload, whose pods now crash-loop for the reason above. Remove or
  scale that workload to zero. A follow-up chart release drops it.
- **Bare metal**: the command does not change. `authup start` runs the API
  and the console in one process. `authup start client.admin-console` is refused and a
  `client.admin-console` section of the configuration file is not read (see the entry
  above). Remove both.
- **`TRUSTED_ORIGINS`**: drop the console's former origin. It serves nothing
  now, but the provisioner keeps re-asserting every listed origin into the
  system clients' redirect allowlists on each boot.
- **Reverse proxy**: collapse the two upstreams into one. Under `authup start`
  the API and every console are served by the same listener, so a rule that
  routed `/` to the console port and `/api/` to the server port routes `/` to
  the server port now. See [Nginx](./nginx).
- **Links and bookmarks**: the console moved from the root of its own origin
  to `<publicUrl>/console/admin`.

**Retired environment variables**, none with a successor:
`NUXT_PUBLIC_API_URL`, `NUXT_PUBLIC_PUBLIC_URL`, `NUXT_PUBLIC_COOKIE_DOMAIN`,
`NUXT_PUBLIC_CLIENT_ID`, `NUXT_HOST`, `NUXT_PORT`, and the console's
build-time names `API_URL`, `API_URL_SERVER`, `PUBLIC_URL`, `COOKIE_DOMAIN`
and `CLIENT_ID`. The cookie domain is moot: the console is same-origin with
the API, so there is nothing to widen. Note that `PUBLIC_URL` is unaffected as
a [server-core option](./configuration-server-core); it is the server's own
public URL, and the console's address derives from it.

**New options.** `ADMIN_CONSOLE_ENABLED` / `adminConsole.enabled`
(default `true`) serves the console; with it off nothing mounts it and the
API's two sign-in routes answer `404`. `ADMIN_CONSOLE_PATH` /
`adminConsole.path` substitutes the console package, the same contract
as `ACCOUNT_CONSOLE_PATH`: a directory holding a built `dist/` whose
`index.html` carries the `<!--admin-config-->` marker. `enabled` is read by
both server-core and the console service; `path` only by the console service.
The `features` block of the public status endpoint (`GET /`) gains
`adminConsole`.

**Deliberately gone**: the Nuxt server process and its published bundle.
`@authup/client-admin-console` ships `dist/` only. The `authup-admin-console`
NAME survives in the same release, but as the bin of
`@authup/server-admin-console`, the service that serves that dist (see the
consoles-are-services entry above); `authup start console admin` is the
supported route to it. The bundle stays hostable on a static host of your
own, on its own origin; see
[Admin Console](./configuration-client-admin-console.md#standalone-hosting).

Sign-in changed as well and needs no action. Served from the API's origin, the
console authenticates with the same opaque `HttpOnly` session cookie the
account console uses (`GET /console/admin/login/start` and
`GET /console/admin/callback` against the per-realm `admin-console` client), so
no OAuth2 token reaches the browser's JavaScript. Hosted standalone on a
foreign origin it keeps the browser-side authorization-code flow with PKCE.

### Token introspection requires authorization

`POST /token/introspect` (and its `GET` form) now answers `401` to a request
carrying no credentials, as RFC 7662 section 2.1 requires ("the endpoint MUST
also require some form of authorization"). Two forms are accepted:

- a **live bearer**: `Authorization: Bearer <access token>`. The token may be
  the one being introspected (what `@authup/client-web-kit` sends) or the
  caller's own, for instance a resource server's client-credentials token
  (what the `@authup/server-adapter-*` packages send, minted on the first
  `401` and replayed);
- **confidential client credentials**: `client_id` + `client_secret` in the
  form body or as `Authorization: Basic`, or a `tls` client's certificate. A
  public client (`authMethod: none`) is refused with `invalid_client`; its
  bare `client_id` identifies it but proves nothing.

Authentication is the first layer. The second is WHOSE tokens the caller
may introspect: the caller's own (the subject matches), tokens issued for
the caller's own client (the token's `client_id`), or any token reached by
the new `token_introspect` permission (realm-scoped: an `admin` reaches
everything, a default grant covers the client's own realm). A caller
failing all three receives a bare `{"active": false}`, as RFC 7662
section 2.2 prescribes for a resource "not allowed to introspect". The
server logs the denial, since the response is indistinguishable from a
dead token by design.

**Action required for resource servers** using `@authup/server-adapter-*`
remote verification: grant `token_introspect` to the client behind the
verifier's `creator`, or foreign tokens will verify as inactive. A
downstream application introspecting tokens issued to its own client needs
no grant.

The expired-token report (next section) is gated the same way: it is
reachable only by a caller that proved who it is and may introspect that
token. An expired token is NOT a credential: the authorization middleware
rejects an expired bearer before the endpoint runs, so a request whose
only token is the lapsed one answers `401`.

**Action required** for an integration that called the endpoint anonymously:
send one of the two credentials. Nothing changes for `@authup/client-web-kit`
(it introspects its own token). For the `@authup/server-adapter-*` packages
the credential replay flow is preserved, but verifying foreign tokens now
additionally requires the `token_introspect` grant described above.
`POST /token/revoke` stays open as a deliberate
authup choice: RFC 7009 asks a public client to identify itself by
`client_id` and the server to verify token ownership, but a public
`client_id` proves nothing, and possession of the token already lets its
holder use it. Revoking is the benign action.

### Docker: the image follows the FHS (`/opt/authup`, `/etc/authup`)

The built tree moved from `/usr/src/app` to `/opt/authup`, and the
configuration file is read from `/etc/authup` instead of the working
directory. One mount per concern: code under `/opt`, configuration under
`/etc`, log files under `/var/log`. There is no state directory any more (see
the next entry).

**Action required if you mount a configuration file.** Mount it at the new
path; the old one is not read any more.

```diff
 volumes:
-  - ./authup.yml:/usr/src/app/authup.yml
+  - ./authup.yml:/etc/authup/authup.yml
```

Miss this and nothing fails loudly: the container boots on its defaults. A
`rootPath` in that file that spelled `/usr/src/app` needs the same change. No
release read `/usr/src/app/authup.yml` (the v1.0.0-beta.63 image read the
retired `authup.server.core.conf` family from its working directory), so a
deployment moving to `authup.yml` changes the name and the mount path at once.

### `writableDirectoryPath` is replaced by two purpose-named keys

The key named one directory for two things that sit on opposite sides of a
trust line: the production log files the process writes, and the provisioning
files an operator authors and the process only reads. It is gone, replaced by
one key per concern.

| Was | Is | Environment variable | Default |
|---|---|---|---|
| `writableDirectoryPath` (log files) | `logDirectoryPath` | `LOG_DIRECTORY_PATH` | `logs` |
| `writableDirectoryPath` (provisioning) | `provisioningDirectoryPath` | `PROVISIONING_DIRECTORY_PATH` | `provisioning` |

Both resolve against `rootPath` when relative, exactly as the old key did.
`logDirectoryPath` is now the only directory the process writes to, so the
provisioning directory can be mounted read-only (`:ro`).

**Provisioning is read from the new key directly, not from a `provisioning`
subdirectory of it.** The old key appended one; this one names the directory
itself. A deployment whose files sit at `<rootPath>/writable/provisioning`
either points `PROVISIONING_DIRECTORY_PATH` at that path or moves them to
`<rootPath>/provisioning`.

**Action required if you set the old key or use file-based provisioning.**
`WRITABLE_DIRECTORY_PATH` is no longer read, and neither is a
`writableDirectoryPath` in `authup.yml`.

In the image, provisioning moved to `/etc/authup/provisioning` (next to the
configuration file it belongs with) and the log files to `/var/log/authup`.
The `/var/lib/authup` volume is gone. Nothing durable was ever in it: the
database is postgres or mysql, the signing and encryption keys are `auth_keys`
rows, the cache is redis, so it held `http.log` and `error.log` and nothing
else. Drop the mount, and mount the provisioning directory at its new path.

```diff
 volumes:
-  - authup:/var/lib/authup
-  - ./provisioning:/var/lib/authup/provisioning
+  - ./provisioning:/etc/authup/provisioning
```

A mount kept at `/var/lib/authup` is not an error. It silently does nothing.
From the release after v1.0.0-beta.64 on, a provisioning directory the new
key does not find is reported once at boot, as an `info` line naming the
resolved path (`Provisioning directory ... does not exist; file-based
provisioning is skipped.`); it is not refused, since provisioning is optional
and the image points the key at a directory it does not create. The log files
are written inside the
container layer unless `/var/log/authup` is mounted, which is the ordinary
posture for a container that logs to a collector.

### Authup boots on SQLite when no database is configured

Outside production, a process started with no database configuration now falls
back to the `better-sqlite3` driver and writes `db.sqlite` into the working
directory, instead of exiting with "The database configuration could not be
read from env variables.". That is what the `db` configuration key and the
[Database](./configuration-server-core-database.md) guide have both described
for some time, while nothing implemented it, so no surface booted
unconfigured. `npx authup@latest start` now works with no configuration at all.

**Production is unchanged.** `better-sqlite3` is still refused when the
environment is `production`, which is what the Docker image sets, so a
container still requires PostgreSQL or MySQL. That refusal now names the
variables to set instead of reading as a generic environment failure.

`authup migration run` and the two CI runners under `apps/server-core/scripts/`
are deliberately not covered and still fail when nothing is configured. SQLite
runs no migrations, so a fallback there would create a database file, report
"No migrations are pending" and exit `0`.

**Action required only if** you relied on the crash as the signal that database
configuration was missing in a non-production environment. Such a process now
starts against an empty local SQLite file rather than exiting.

### The seeded development origin moves to vite's default port

`DEVELOPMENT_ORIGIN`, the origin appended to `trustedOrigins` outside
production, changes from `http://localhost:3010` to `http://localhost:5173`.
The admin console's dev server no longer pins a port, so it takes vite's
default like the account console, and both now pin `strictPort` so a taken
port fails loudly instead of shifting to an origin nothing trusts.

This makes the account console's standalone dev server work with no
configuration for the first time: it was already on 5173, which was not the
seeded origin, so its sign-in round-trip was refused unless
`TRUSTED_ORIGINS` named it by hand.

Only one standalone console can hold the port. Run the other through
`authup dev`, which serves every console on the API's own origin and needs no
seeded origin at all, or give it its own `TRUSTED_ORIGINS` entry.

**Action required only if** you run a console dev server on `:3010` (a
non-production deployment trusted that origin automatically and no longer
does). Set `TRUSTED_ORIGINS=localhost:3010`, or move to the default port.

## v1.0.0-beta.63

### Introspecting an expired token now returns its payload

`POST /token/introspect` answers `200` with `"active": false` **and the token's
payload and subject claims** for an expired token, where it previously raised
`401`. A relying party can now tell the person whose session ended who they
were - "your session expired, Alice" - instead of only that something failed.

A token the server cannot read at all - malformed, a bad signature, a `kid`
naming no known key - is also reported now, as a bare `{"active": false}`. It
answered `401` (or `404`) before. RFC 7662 section 2.2 requires this: a token
that "does not exist on this server" is reported, not raised. A missing `token`
**parameter** is still a malformed request and still answers `400`.

**`permissions` is no longer returned for an inactive token**, expired ones
included. It names who the token belonged to, not what they were allowed to do.
A caller that read `permissions` off an introspection response must check
`active` first - which it should have been doing regardless.

### Token revocation answers 200, and answers it for invalid tokens too

`POST /token/revoke` returned `202`. It now returns **`200`**, the status RFC
7009 section 2.2 names. Both are 2xx, so a client checking the status class is
unaffected; a client comparing against `202` exactly is not.

The same `200` is now returned for a malformed or unverifiable token, per the
same section - "invalid tokens do not cause an error response since the client
cannot handle such an error in a reasonable way". Expired tokens already
behaved this way. The point of the rule is that an invalid token is
indistinguishable from a revoked one, so do not expect to detect a bad token
from the response.

**Action required if you branch on the failure.** A client that treated a `401`
from introspection as "the token is dead" now has to read `active`, which is the
field RFC 7662 defines for it.

`@authup/client-web-kit` is updated in step: its store refuses to commit a
session for a response reporting `active: false`, which it previously ignored -
so a revoked or expired token restored from cookies rendered as authenticated
until the next protected request failed. Upgrade the kit alongside the server.

### A bearer token whose key is unknown answers 401, not 404

An access token whose `kid` names no key, an encryption key, or a disabled key
was reported as `404 jwk_not_found` on every route. It is now `401` with the
`invalid_token` code, which is what a resource server expects from a credential
it cannot verify. The practical effect is that clients recover from a key
rotation instead of treating it as a missing resource.

### 401 responses from protected routes carry `WWW-Authenticate`

Per RFC 6750 section 3, a `401` from a protected resource now carries
`WWW-Authenticate: Bearer error="invalid_token", error_description="..."`, or a
bare `Bearer` when the request presented no credentials at all. The token
endpoint's own `401` (`invalid_client`, RFC 6749 section 5.2) deliberately does
not carry the header, since it is not a bearer failure. Purely additive.

### Identity provider updates keep attributes they do not mention

`POST /identity-providers/:id` replaced the provider's whole extra-attribute
set, so an update that said nothing about a key deleted it. Automation written
before `requiredAmr` / `requiredAcr` existed therefore turned the upstream
assurance gate off just by updating an OAuth2 provider. A partial update now
keeps attributes it never mentioned. Send an attribute as `null` to clear it.
Changing a provider's `protocol` still replaces the set, so the old protocol's
configuration (including its secret) does not linger.

### The identity provider assurance gate checks the id_token audience

With `requiredAmr` or `requiredAcr` set, the upstream `id_token` must now carry
the provider's `clientId` as its **only** audience, and an `azp`, if present,
must name it too. OIDC Core section 3.1.3.7 item 3 rejects a token listing any
audience the client does not trust, and authup has no trusted-audience setting,
so the client's own id is the only trusted one.

Providers with neither allow-list set are unaffected, and a conformant OIDC
provider issuing a token for one relying party satisfies this already. An
upstream that mints one id_token for several audiences at once will start
failing logins when you opt into assurance.

### Docker: the writable directory moved to `/var/lib/authup`

**Superseded by the next release, and the mount and variable below are dead
there.** The writable directory was split into a log directory and a
provisioning directory, `WRITABLE_DIRECTORY_PATH` is not read any more, and the
image keeps no state directory at all. Upgrading from before this release to a
newer one means following the FHS entries above instead of this one; it is kept
because it is what the v1.0.0-beta.63 image does.

The image wrote its runtime files to `/usr/src/app/writable`, inside the
application install directory. It now uses `/var/lib/authup`, which is where
the filesystem hierarchy standard puts mutable application state and which is
a cleaner mount point than a path nested in the install tree.

**Action required if you mount a volume at the old path.** Update the mount
target; the volume itself is unchanged.

```diff
 volumes:
-  - authup:/usr/src/app/writable
+  - authup:/var/lib/authup
```

The same applies to a bind-mounted provisioning directory:
`-v /path/to/provisioning:/var/lib/authup/provisioning`.

Miss this and nothing fails loudly: the container starts, writes its
production log files inside the container layer instead of the volume, and
finds no provisioning files, so file-based provisioning silently stops being
applied. Set `WRITABLE_DIRECTORY_PATH=/usr/src/app/writable` to keep the old
location instead.

Only the image default changed. Running outside Docker still defaults to
`writable` relative to the application root, so an unprivileged `npx` or
bare-metal start is unaffected.

### A relative `writableDirectoryPath` now resolves against `rootPath`

The documented behavior - a relative path is resolved against `rootPath` -
was implemented for `themeDirectoryPath`, `authConsolePath` and
`accountConsolePath` but not for `writableDirectoryPath`, which stayed
relative to the process working directory and ignored `rootPath` entirely.
It now resolves like its siblings.

This only changes behavior for a deployment that sets `rootPath` to something
other than the working directory **and** gives `writableDirectoryPath` a
relative value. Absolute values, and the default, are unaffected.

### `GET /identity-providers/:id` now requires authentication

The endpoint was anonymous. It now requires an identity holding one of
`IDENTITY_PROVIDER_READ`, `IDENTITY_PROVIDER_UPDATE` or
`IDENTITY_PROVIDER_DELETE` for that provider's realm. A request without a
token answers `401`; an authenticated caller lacking the permission answers
`403` with code `permission_evaluation_failed`.

The record read carries the provider's extra attributes, which for an OAuth2
provider include `clientSecret` and for an LDAP provider the bind password.
The previous behavior handed those to anyone who knew a provider id.

**Action required only if you read a single provider without a token.** The
collection stays anonymous, because the hosted login page lists providers
before anyone signs in, and it never carries the extra attributes. Read the
one provider from it instead:

```http
GET /identity-providers?filter[id]=<provider-id>
GET /identity-providers?filter[name]=<provider-name>
```

Both key forms the record route accepted are filterable, so a caller
addressing a provider by name has a substitute too.

## v1.0.0-beta.62

### `auth_identity_provider_accounts` gains a unique constraint

`(provider_id, provider_user_id)` becomes unique, so one external identity
belongs to exactly one local user. Until now that invariant was enforced only
by a read-then-write in the application, with no transaction and no row lock,
so two concurrent logins or link completions for the same upstream subject
could both insert. After that the subject resolved to whichever row the
database happened to order first.

**Action required only if your deployment already holds such duplicates.**
The migration checks first and aborts the boot with the number of affected
groups rather than a hash-named driver error. Find them with:

```sql
SELECT provider_id, provider_user_id, COUNT(*)
FROM auth_identity_provider_accounts
GROUP BY provider_id, provider_user_id
HAVING COUNT(*) > 1;
```

Keep the row whose `user_id` names the account the person actually uses, and
delete the rest. The unique index cannot be created while duplicates exist,
so the boot would fail either way; the check only makes the reason readable.

### Federated login: completion hardening

- A federated login must carry the authorization code request it completes.
  `GET /identity-providers/:id/authorize-out` refuses a request without
  `codeRequest` (`invalid_request`). SDK consumers building their own login
  page pass it through the client:
  `client.identityProvider.getAuthorizeUri(id, { codeRequest })`; the bare
  `getAuthorizeUri(id)` URL no longer starts a login on its own.
- The callback completes the request by redirecting the browser to the
  client's own `redirect_uri` with `code` and `state` (RFC 6749). A refusal
  after the callback lands on the hosted login page instead of a JSON body,
  and a provider answering with `error` (the user cancelled) does the same.
- A custom-scheme `redirect_uri` (`myapp://cb`, RFC 8252) is served through
  an interstitial page that launches the app. Script-capable and local
  schemes (`javascript:`, `data:`, `vbscript:`, `blob:`, `filesystem:`,
  `file:`, `about:`) are refused everywhere: as a client redirect pattern, at
  `/authorize`, and at the callback.
- A `redirectUri` / `postLogoutRedirectUri` pattern carrying userinfo
  (`https://user:pass@app/**`) is refused by the client validator, as is a
  `redirect_uri` carrying one at `/authorize` and `/logout`. An existing
  client row holding such a pattern cannot be saved again until the pattern
  is fixed, and a provisioning file declaring one fails the boot with the
  file path and the issue.
- The pending-login state a federated login or an account link carries
  moved to its own cache namespace, so a login or link started on the
  previous version and completed after the upgrade is refused
  (`invalid_request`, up to the 30 minute state lifetime); the person starts
  it again. Relevant for a rolling upgrade over a shared Redis only.
- The identity-provider form's read-only "Redirect URL" now shows the
  callback (`/identity-providers/<id>/authorize-in`), the value to register
  at the external provider. It used to show `authorize-out`, which is the
  URL that starts a login, not the one the provider redirects back to.
- A substituted auth console package (`AUTH_CONSOLE_PATH`) must be built
  against render contract version 2, which adds the interstitial route
  `/identity-providers/:id/authorize-in` and its `IdentityProviderCallbackPayload`;
  a package exporting an older `CONTRACT_VERSION` is refused at boot.

## v1.0.0-beta.60

### Fixed: external identity-provider login

The token exchange against an external OAuth2 / OIDC provider never sent the
`code` parameter, so **every federated login has failed since
v1.0.0-beta.28** with an `invalid_request` from the provider's token
endpoint. The callback passed the raw code string where the authenticator
expected `{ code }`, and the HTTP client spread it into indexed body keys
(`0=d&1=b&...`). **No action is required** beyond upgrading. A callback that
arrives without a code is now rejected with a `400` instead of an opaque
upstream failure.

### `auth_sessions.client_id` is the client-subject foreign key only

One browser session legitimately serves several applications (the hosted auth
pages and the account console share the IdP origin by design), so a single
column could never name all of them: it was last-writer-wins and accurate for
none. Per-application attribution moved one level down, onto
`auth_session_tokens.client_id`.

`auth_sessions.client_id` now means what its foreign key always implied (the
subject of a **client** session) and is `NULL` for a user's session. Nothing
writes the authorizing application there anymore.

- **Runbooks that sign an identity out of one application must change**:
  `DELETE /sessions?filter[clientId]=...` no longer matches user sessions.
  Use `DELETE /session-tokens?filter[clientId]=...`, which revokes that
  application's tokens and leaves the session alive so the others stay signed
  in. To sign an identity out everywhere, filter by `userId` instead.
- **Sessions created before the upgrade keep the old value.** No backfill
  ships, because the column is behind `ON DELETE CASCADE`: until those rows
  expire (session lifetime, three days by default), deleting a retired client
  still force-logs-out the users whose sessions recorded it. Either wait out
  the lifetime before deleting a client, or run
  `UPDATE auth_sessions SET client_id = NULL WHERE sub_kind <> 'client'`.

### Schema migration: constraint names, MySQL column widths, 140 indexes

Two migrations apply. Both are safe to run on a populated database, and the
round trip is verified in CI against MySQL and PostgreSQL, but the second one
is not instant on a large instance. **Run `authup migration run` before the
rolling restart** rather than letting the first pod apply it under traffic.

- Index, unique and foreign-key names move onto the values TypeORM derives
  from the entity metadata. Names have no runtime meaning; this only ends a
  split where two naming regimes coexisted and every generated migration
  emitted 32 renames before its actual change.
- **MySQL only**: 15 `uuid` columns widen from `varchar(36)` to the
  `varchar(255)` TypeORM derives for them. This rewrites those tables, blocks
  writes for the duration and needs disk headroom for the copy. It runs first
  and is re-runnable, so an interrupted upgrade retries cleanly.
- 140 indexes are added, backing the filter and sort vocabulary each entity
  advertises (see below) and the remaining foreign-key columns. On PostgreSQL
  the migrations run in one transaction, so the largest tables
  (`auth_events`, `auth_sessions`, `auth_session_tokens`) are locked for the
  duration of the build.
- Three orphaned tables are **dropped with their rows**:
  `auth_authorization_codes`, `auth_refresh_tokens` and
  `auth_identity_provider_roles`. Each was superseded years ago (codes moved
  to cache blobs, refresh tokens to `auth_session_tokens`, provider roles to
  `auth_identity_provider_role_mappings`) and no entity has described them
  since. Back them up first if you still read them out of band.

### API: `meta.schema.sort` is now `meta.schema.sorts`

The query-capable `GET` endpoints describe their vocabulary under
`meta.schema`. Its sort key was renamed `sort` → `sorts` (rapiq 2.1.0, which
made `sorts` canonical on every developer-authored surface). **A client that
reads `meta.schema.sort` must follow**; there is no alias. The `?sort=-name`
URL parameter is unchanged.

Filters and sorts are also index-anchored now: every key an endpoint allows
is backed by a real index, so single-key filters and sorts behave exactly as
before. The one narrowing is a **multi-key sort** with no matching composite
index prefix, which is now dropped whole rather than executed: the request
still succeeds, unsorted.

## v1.0.0-beta.59

### Security fix: redirect patterns with a host wildcard

A `redirectUri` / `postLogoutRedirectUri` pattern carrying a `*` in its host
(`https://*.example.com/**`) matched more than its host. The matcher treats
`/` as its only boundary, while a URL authority also ends at `?`, `#` and
`\`, so `https://evil.test?.example.com/cb` matched the pattern above and an
authorization code was issued to `evil.test`.

The candidate is now canonicalized before matching, so the string that gets
authorized is the string the browser navigates to. **No action is required**,
and no legitimate redirect stops matching. Three side effects are worth
knowing:

1. Both the request and the stored pattern are normalized before comparison,
   so a host differing only in case, an explicit default port (`:443` on
   https) and `.`/`..` segments resolve on either side. A path-scoped pattern
   can no longer be walked out of with `..`, and a pattern that was written
   non-canonically (`https://APP.example.com/**`, `https://app.example.com:443/**`)
   now matches the requests it always looked like it should.
2. `**` is no longer accepted inside the host of a pattern. It matches the
   rest of the value outright, so `https://**.example.com/**` read as "any
   subdomain" but accepted every origin. A single `*` is unchanged: it matches
   any run of characters that does not cross a `/`, so it spans dots and
   `https://*.example.com/**` covers `https://a.b.example.com/cb` as well as
   `https://a.example.com/cb`. A stored pattern is not rewritten; only new
   writes are rejected.
3. `TRUSTED_ORIGINS` rejects the same shape at startup, with a message naming
   the offending value.

### `client/web` was renamed to `client/admin-console`

The rename of the admin console app (`@authup/client-web` →
`@authup/client-admin-console`) reaches the operator surface. There is **no
backwards alias**, and an unknown selector is now a hard error instead of a
silent success:

- **Docker**: `docker run authup/authup client/web start` →
  `client/admin-console start`. The entrypoint used to exit `0` on an unknown
  service, so this previously looked like a healthy container that started
  nothing. It now exits `1`.
- **Launcher config**: a `client.web` section in `authup.conf` is no longer
  read. Rename it to `client.admin-console`, otherwise every key in it
  (`port`, `host`, `apiUrl`, `cookieDomain`) silently falls back to its
  default.
- **CLI**: `authup start client/web` → `authup start client/admin-console`.
- **Binary**: `authup-ui` → `authup-admin-console`.

### `admin-console` and `account-console` are reserved client names

Both names are now provisioned as system clients in every realm. If a client
of either name already exists, **it is taken over** rather than left alone:
the provisioner overwrites `name`, `realmId`, `authMethod`,
`tokenBindingMethod`, `builtIn`, `active`, `grantTypes`, `scope`,
`redirectUri` and `postLogoutRedirectUri`, which makes it a public
(secret-less) auto-consenting client.

Rename any existing client on those names **before** upgrading. Attributes
outside that list (`displayName`, `description`, `accessPolicyId`, junction
rows) are preserved.

### The per-realm `web` client was removed

The shared `web` system client is no longer provisioned. Authup's own
consoles were moved off it earlier (`admin-console` / `account-console`);
it existed purely for downstream applications and was default-on attack
surface (auto-consent + `global` scope in every realm).

**Existing `web` rows are not touched**: logins against them keep working.
Two behavior changes require action:

1. `PUBLIC_URL` / `TRUSTED_ORIGINS` changes no longer propagate to the
   leftover rows; their `redirectUri` / `postLogoutRedirectUri` are
   frozen as-is.
2. Realms created after the upgrade get no `web` client, so a
   `client_id=web` login breaks there.

Register a client of your own instead. To keep the every-realm semantics,
declare it once via a [wildcard realm entry](./provisioning.md#realm-wildcard-name)
(`realms[].attributes.name: "*"`), which also offers a declarative `absent` cleanup for
the leftover `web` rows. `CLIENT_WEB_NAME` was removed from
`@authup/core-kit`, and `web` is a regular, creatable client name again.

## v1.0.0-beta.52 (was: next release after v1.0.0-beta.51)

### Login redirect allowlist: set `TRUSTED_ORIGINS`

Interactive login runs through the authorization-code flow against a per-realm `web` client
whose redirect allowlist is built from the origin of `PUBLIC_URL` plus every entry in
`TRUSTED_ORIGINS` (renamed from `ADDITIONAL_DOMAINS`).

**If your web UI is served from a different origin than `PUBLIC_URL`** (e.g. UI on
`https://app.example.com`, server on `https://auth.example.com`) **you must set**:

```dotenv
TRUSTED_ORIGINS=app.example.com
```

Otherwise every login fails after the redirect with an opaque OAuth2 error. Entries may be
bare hosts (expanded to both `http` and `https`) or full origins; comma-separated.

::: warning Security
Each trusted origin is added to a `builtIn` (auto-consent) client carrying the `global`
scope: an allowlisted origin can obtain full-permission user tokens. Only list origins you
control.
:::

### Refresh-token rotation (hard cutover)

Every `refresh_token` grant now rotates: the presented token is retired and a fresh pair is
issued. Refresh tokens minted **before** the upgrade are rejected with `invalid_grant`:
active users have to sign in once after the upgrade. Replaying an already-consumed refresh
token revokes the whole session family (RFC 6819 §5.2.2.3). A multi-tab tolerance window can
be configured via `TOKEN_REFRESH_GRACE_PERIOD` (seconds, default `0` = strict).

### Access-token TTL default lowered: 3600 → 900 seconds

Shrinks the revocation blind spot for stateless JWKS-verifying adapters. Override via
`TOKEN_ACCESS_MAX_AGE` (seconds) if your deployment depends on longer-lived access tokens.

### Authorize & token flows are realm-bound

An identity can only authorize (or redeem a code / refresh a token) against a client in
**its own realm**: a cross-realm attempt yields `login_required` / `invalid_grant`.
Consequences:

- Master-realm admins can no longer sign into other realms' applications through the
  built-in `web` client; use an identity of the target realm.
- A client identified **by name** at `/authorize` now requires a realm hint
  (`realm_id`), since every realm has a `web` client.

### Implicit & hybrid response types removed

`response_type=code` is the only supported response type (OAuth 2.1 posture). Public clients
must use PKCE and `state` unconditionally; the `id_token` is minted at the `/token` exchange.
RPs still using `token` / `id_token` / hybrid response types must migrate to the code flow.

### RP-initiated logout & discovery corrections

- New `end_session_endpoint`: `GET/POST /logout` (advertised in the realm discovery
  document). Downstream apps should end the shared authup session by redirecting there with
  an `id_token_hint`.
- `post_logout_redirect_uri` is honored only when it matches the client's **new, separate**
  `post_logout_redirect_uri` column: a URI matching only the login `redirect_uri` is
  rejected. Set the column for clients that use post-logout redirects (the provisioned
  `web` client is populated automatically).
- Discovery `revocation_endpoint` was corrected from `…/token` to `…/token/revoke`
  (RFC 7009).

### Minimum password length raised to 10

New password writes (user create/update, registration, password reset) reject values shorter
than 10 characters (configurable via `PASSWORD_MIN_LENGTH`). Existing password hashes keep
verifying; nobody is forced to reset. File-provisioned users whose configured password is
shorter than the floor now fail provisioning validation at startup.

### `Client.grantTypes` is now enforced

A non-null `grantTypes` value (space- or comma-delimited) acts as an allowlist at the
`/token` grants and the `/authorize` code request; violations fail with
`unauthorized_client`. `null` keeps allow-all semantics, so only clients that *set* the
column are affected: review clients that stored decorative values (e.g. a client listing
only `authorization_code` will fail token refreshes until `refresh_token` is added). The
provisioned per-realm `web` client already lists `authorization_code refresh_token`.

### Also notable (no action required)

- **Session management**: `GET/DELETE /sessions` API plus a sessions UI ("This device"
  marker, "log out other devices", admin force-logout).
- **OIDC prompt surface**: `/authorize` supports `prompt` (`none|login|consent|select_account`),
  `max_age` and `login_hint`; the `@authup/client-web-kit` URL builder now defaults to
  `prompt=select_account`, so kit-based apps inherit an account chooser on lingering
  sessions (pass an explicit `prompt` to opt out).
- **id_token claims**: `auth_time` now reflects the real authentication instant and a `sid`
  (session id) claim is included.
