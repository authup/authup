# Provisioning

Provisioning allows you to declaratively define the initial state of your Authup instance:
users, roles, permissions, scopes, clients, paths, and their relationships.

On every server startup, the provisioning system synchronizes the declared state into the database.
Built-in defaults (admin user, admin role, system permissions) are always applied first.
Your custom provisioning files are merged on top.

## Per-Realm System Clients

Every realm automatically gets two built-in, public OAuth2 clients:

| Name              | Used by                                                          |
|-------------------|------------------------------------------------------------------|
| `admin-console`   | Authup's [admin console](./configuration-client-admin-console.md), the administration surface served at `<publicUrl>/console/admin`: selecting a realm on its login screen redirects the browser to `/authorize?client_id=admin-console&realm_id=<id>` |
| `account-console` | Authup's [account console](./account-console.md), the self-service surface served at `<publicUrl>/console/account`: its sign-in redirects the browser to `/authorize?client_id=account-console&realm_id=<id>` |

Both authenticate end users via the authorization-code flow with PKCE.
Splitting them keeps concerns separate per application: sessions and audit
events carry the client they were issued for, and an access policy bound to
`admin-console` restricts who may newly log in to the admin console without
affecting logins of your own applications. The policy gates
admission (the authorization-code flow and code redemption), not tokens that
were already issued.

::: warning The `web` system client was removed
Earlier releases additionally provisioned a shared, auto-consenting `web`
client into every realm for applications embedding
`@authup/client-web-kit`. That client no longer exists: register your own
client instead: in one realm (admin console, API, or a provisioning file),
or in every realm via a [wildcard realm entry](#realm-wildcard-name).

Existing `web` rows are left untouched: they keep working, but changes to
`publicUrl` / `trustedOrigins` no longer propagate to their redirect
allowlists, and realms created after the upgrade do not get one. Once your
applications have moved, delete the leftover rows via the API, or
declaratively with a wildcard `absent` entry (see below). The name `web` is
no longer reserved.
:::

The clients are provisioned for every existing realm on startup and for any
realm created at runtime. Provisioning is idempotent: re-runs refresh the
`redirectUri` allowlists but never duplicate anything.

Their attributes are fixed (identical for both, except `name`):

| Attribute         | Value                                                              |
|-------------------|--------------------------------------------------------------------|
| `name`            | `admin-console` / `account-console`                                |
| `authMethod`      | `none` (public: no secret, PKCE required)                        |
| `tokenBindingMethod` | `none`                                                         |
| `builtIn`         | `true`                                                            |
| `grantTypes`      | `authorization_code refresh_token`                                |
| `active`          | `true`                                                            |
| `redirectUri`     | `<origin>/**` for every trusted app origin (see below)            |
| `postLogoutRedirectUri` | the same `<origin>/**` patterns                             |

Because the system clients are built-in and `builtIn` is stripped from any
client you create yourself, their names (and `system`) are reserved.
Attempting to create or rename a client to one of them returns a
`400 Bad Request`.

::: tip Restricting the admin console
Binding an access policy to the `admin-console` client (its `accessPolicyId`)
denies new authorization-code admission (and code redemption) for the admin
console to identities that fail the policy. It is admission control, not
continuous enforcement: the `refresh_token` grant is not re-evaluated, so
already-issued refresh tokens keep working until they expire. To evict an
identity that was admitted before the policy changed, revoke the tokens issued
for that application (`DELETE /session-tokens?filter[clientId]=...`). This
leaves the browser session alive, so the other applications riding it stay
signed in. To sign one identity out everywhere instead, revoke its sessions
(`DELETE /sessions?filter[userId]=...` or the sessions UI).

One more caveat: the gate evaluates identity data only (realm, identity
type, time windows, compositions thereof); role-membership conditions are
not expressible there yet. Regular users do not need the admin console:
password, MFA, session and application self-service live on the
[account console](./account-console.md) (`<publicUrl>/console/account`), so
restricting the admin console to your administrators is a reasonable
default posture.
:::

### Extending a system client

The attributes above are derived from configuration and are reasserted on
every start. Writing a different value to any of them, from a provisioning
file or through the API, is reverted at the next boot and no error is
raised. Redirect patterns in particular are configured through
`trustedOrigins` (below), not per client.

Every other attribute is left untouched and survives a restart.
`displayName` is seeded once at creation (`Admin Console`,
`Account Console`) and then belongs to you. A provisioning file may
therefore declare a system client to set `displayName`, `description`,
`baseUrl`, `backchannelLogoutUri` or `accessPolicyId`, and to assign additional roles,
permissions and scopes:

```yaml
realms:
    - attributes:
          name: master
      relations:
          clients:
              - attributes:
                    name: admin-console
                    builtIn: true
                    displayName: Example Admin Console
```

Scope assignments are additive. The built-in `global` and `openid` bindings
are re-created when missing, and nothing is ever removed. Declaring
`builtIn: true` is optional but keeps the first boot free of a takeover
warning, which is logged when a client on a reserved name is found without
the flag.

### Trusted app origins

The `redirectUri` allowlist is derived from the set of trusted app origins:
the origin of `publicUrl` plus every entry in `trustedOrigins`
(`TRUSTED_ORIGINS`). An entry may be a full http(s) origin
(`https://app.example.com`; other protocols are rejected) or a bare host
(`hub.local`, `hub.local:8080`): a bare host expands to both its http and
https origin; pass a full origin to restrict to one scheme. Each origin contributes one `<origin>/**` redirect
pattern. (CORS is independent of this list: the API reflects any origin by
default, since OAuth2 clients are registered at runtime on domains unknown at
startup; an explicit allowlist can be configured via the `middlewareCors`
options.)

::: danger Security
The system clients are built-in with the `global` scope, so **any** allowlisted
origin can complete a login and obtain a full-permission token. Only add
origins you fully control to `trustedOrigins`. The list is deployment-wide:
each entry is a valid redirect target for the system clients of **every** realm.
In a deployment with one realm per tenant, an origin added for tenant A can also
complete a login in tenant B's realm, so do not add an origin one tenant
controls. Register a client of its own in that tenant's realm instead, with the
application's callback URL (`https://app.example.com/callback`) as its
`redirectUri`. The consoles authup serves need
no entry: they live on the `publicUrl` origin. In non-production, the admin
console's vite dev server origin (`http://localhost:3000`) is seeded
automatically so the realm-selection login works out of the box; in production
nothing is seeded. Set `trustedOrigins` explicitly for any application origin
other than `publicUrl`.
:::

## Realm Wildcard (`name: "*"`) {#realm-wildcard-name}

A realm entry named with the literal `*` applies its relations to **every**
realm: all realms existing at startup and every realm created later at
runtime. Declare an entity once and each realm gets its own copy, with the
target realm's id injected. Realm-level attributes and a realm-level
`strategy` are not allowed on a wildcard entry (it selects realms, it does
not declare one); the per-entity `strategy` vocabulary is fully available
on its children.

::: warning Quote the asterisk in YAML
A bare `*` is a YAML alias token, so `name: *` is a parse error. Always
write `name: "*"`.
:::

The canonical use case is a login client for your own applications in every
realm (the replacement for the removed `web` system client), including an
optional cleanup of leftover `web` rows:

```yaml
realms:
    - attributes:
          name: "*"
      relations:
          clients:
              - attributes:
                    name: portal
                    displayName: Portal
                    authMethod: none
                    grantTypes: authorization_code refresh_token
                    redirectUri: https://portal.example.com/**
                    postLogoutRedirectUri: https://portal.example.com/**
                    builtIn: true      # opt-in auto-consent, was web's behavior
                relations:
                    globalScopes:
                        - global
                        - openid
              # optional: sweep the legacy web rows out of every realm
              - attributes:
                    name: web
                strategy:
                    type: absent
```

Another common template is a realm administrator in every realm:

```yaml
realms:
    - attributes:
          name: "*"
      relations:
          users:
              - attributes:
                    name: realm-admin
                    password: replace-with-a-strong-secret # set per deployment!
                relations:
                    globalRoles:
                        - realm_admin
```

Semantics:

- **Strategies work per child, across all realms.** The default
  `createOnly` seeds each realm once; after that the realm's own
  administrators own the row (a later boot does not revert their edits, and a
  user or client that already existed under that name receives none of the
  entry's role, permission or scope bindings).
  `merge` / `replace` reassert the declared attributes in every realm on
  every boot. `absent` removes the named entity from every realm.
- **An explicit realm block wins.** For a realm that is also declared
  explicitly (in any provisioning file), the wildcard entry is deep-merged
  UNDER the explicit block: the explicit block wins per attribute and
  relation lists are unioned.

  A declared entity also owns its own lifecycle. When both sides declare the
  same entity, the explicit child's `strategy` applies, and if it declares
  none it falls back to the default (`createOnly`) rather than inheriting the
  wildcard child's. This is what makes the sweep below safe to combine with an
  explicit declaration: a wildcard `absent` child removes the entity from
  every realm that does *not* declare it, and leaves the realms that do.
- **Reserved client names are rejected.** A wildcard entry declaring
  `system`, `admin-console` or `account-console` fails validation at
  startup: those clients are system-owned and reasserted from
  configuration on every boot.
- Only the literal `*` is supported; partial patterns (`tenant-*`) are
  rejected.

::: warning Template users carry template credentials
A wildcard user with a static password puts the same credential into every
realm. Prefer role / scope / client scaffolding in the wildcard entry, and
create real users per realm, or at minimum rotate the seeded password
immediately.
:::

## File-Based Provisioning

Place one or more provisioning files in the provisioning directory.
It defaults to `./provisioning` (relative to the application root) and can be configured
via the `PROVISIONING_DIRECTORY_PATH` environment variable. The Docker image sets it to
`/etc/authup/provisioning`, next to the configuration file: these files are operator-authored
input, and the process only ever reads them.

Supported formats: `.json`, `.yaml`, `.yml`, `.ts`, `.mts`, `.mjs`, `.js`.

When multiple files exist in the directory, they are loaded alphabetically and merged.
If two files define the same entity (same `name` + scope), the later file wins.

Provisioning files are **validated on load** with the same field rules the API
enforces on entity creation: an invalid entity (missing or malformed `name`,
invalid `email`, unknown policy `type`, ...) aborts startup with a validation
error instead of being silently provisioned. Identifier fields are
canonicalized (trimmed and lowercased), and attribute keys that are not part
of the entity's schema are stripped. Unlike the API, provisioning files may
set `builtIn: true` on policies, permissions, scopes, roles, realms, and
clients, and a user's `email` is optional (a placeholder is generated).

Attribute keys use **camelCase** (`realmId`, `displayName`, `authMethod`, …).
Snake_case keys (`realm_id`, `display_name`, …) are not accepted: unmounted
keys are stripped by the validator, so a stale snake_case key is silently
dropped. Write provisioning files in camelCase.

### Docker / Kubernetes

Mount your provisioning files into the container's provisioning directory:

```bash
docker run -v /path/to/provisioning:/etc/authup/provisioning authup/authup
```

Or set the provisioning directory explicitly:

```bash
docker run \
  -e PROVISIONING_DIRECTORY_PATH=/data/provisioning \
  -v /path/to/provisioning:/data/provisioning \
  authup/authup
```

### Example (TypeScript)

```typescript
// provisioning/seed.ts
export default {
    permissions: [
        { attributes: { name: 'project_read' } },
        { attributes: { name: 'project_write' } },
    ],
    roles: [
        {
            attributes: { name: 'project-manager' },
            relations: {
                globalPermissions: ['project_read', 'project_write'],
            },
        },
    ],
    realms: [
        {
            attributes: { name: 'acme' },
            relations: {
                users: [
                    {
                        attributes: { name: 'alice', password: 'replace-with-a-strong-secret' },
                        relations: { globalRoles: ['project-manager'] },
                    },
                ],
                clients: [
                    {
                        attributes: { name: 'acme-app', authMethod: 'secret', secret: 'my-secret' },
                        relations: { globalPermissions: ['*'] },
                    },
                ],
            },
        },
    ],
};
```

### Example (YAML)

```yaml
# provisioning/seed.yaml
permissions:
  - attributes:
      name: project_read
  - attributes:
      name: project_write

roles:
  - attributes:
      name: project-manager
    relations:
      globalPermissions:
        - project_read
        - project_write

realms:
  - attributes:
      name: acme
    relations:
      users:
        - attributes:
            name: alice
            password: replace-with-a-strong-secret
          relations:
            globalRoles:
              - project-manager
      clients:
        - attributes:
            name: acme-app
            authMethod: secret
            # a plaintext (hashed before it is stored) or a bcrypt hash
            secret: replace-with-a-strong-secret
            secretHashed: true
```

## Schema Reference

### Root

The top-level object has six optional arrays. Items at this level are **global** (not scoped to any realm).

| Field         | Type                          | Description               |
|---------------|-------------------------------|---------------------------|
| `paths`       | `PathProvisioning[]`          | Global [folders](#path)   |
| `policies`    | `PolicyProvisioning[]`        | Global policies           |
| `permissions` | `PermissionProvisioning[]`    | Global permissions        |
| `scopes`      | `ScopeProvisioning[]`         | Global scopes             |
| `roles`       | `RoleProvisioning[]`          | Global roles              |
| `realms`      | `RealmProvisioning[]`         | Realms with nested entities |

### Policy

| Field              | Type                     | Description                          |
|--------------------|--------------------------|--------------------------------------|
| `attributes`       | object                   | `name` (required), `type`, `builtIn`, `realmId` |
| `relations`        | object                   | `path` or `globalPath`: the [folder](#path) the policy is filed under |
| `extraAttributes`  | object                   | Policy-specific configuration (e.g. `decisionStrategy`, `attributeName`) |
| `children`         | `PolicyProvisioning[]`   | Child policies (for composite policies) |

### Policy Extra Attributes

Policies use `extraAttributes` for their type-specific configuration. All attribute keys use **camelCase** (the policy `type` values, e.g. `realmMatch`, are camelCase too).

| Policy Type | Attribute | Type | Description |
|---|---|---|---|
| `composite` | `decisionStrategy` | `string` | `unanimous` or `affirmative` |
| `realmMatch` | `attributeName` | `string[]` | Entity attributes to match against identity realm |
| `realmMatch` | `attributeNameStrict` | `boolean` | Require all listed attributes to match |
| `realmMatch` | `identityMasterMatchAll` | `boolean` | Whether master realm identities bypass realm checks |
| `realmMatch` | `attributeNullMatchAll` | `boolean` | Whether `null` attribute values match any realm |
| `attributes` | `query` | `object` | MongoDB-style query (e.g. `{ realmId: { $ne: null } }`) |
| `attributes` | `resource` | `string` | Optional: the entity type the query reads (e.g. `user`). For a type authup knows, every query key must be one of its fields, so a misspelled key is refused instead of denying every record. A value must fit the type of its field and be written as the field holds it (`true`, not `"true"`; a lowercase uuid; an ISO date), custom `attributes.*` keys excepted |
| `attributeNames` | `names` | `string[]` | The attribute names the policy allows (or, with `invert`, denies) |
| `attributeNames` | `resource` | `string` | Optional: the entity type the names belong to (e.g. `user`). For a type authup knows, every name must be one of its fields |
| `time` | `start` | `string` | ISO 8601 start datetime |
| `time` | `end` | `string` | ISO 8601 end datetime |

Example: defining a realm-match policy with custom settings:

```yaml
policies:
  - attributes:
      name: system.realm_match
      type: realmMatch
      builtIn: true
    extraAttributes:
      attributeName:
        - realmId
      attributeNameStrict: false
      identityMasterMatchAll: false
      attributeNullMatchAll: true
```

::: warning Upgrading from a pre-camelCase release
Policy `extraAttributes` persisted **before** the camelCase release (both the attribute keys and
the entity-property names referenced inside `names`, `query`, and `attributeName`) are **not**
migrated automatically; the data migration deliberately leaves `auth_policy_attributes` untouched.
Built-in `system.*` policies self-heal (the provisioner rewrites them to camelCase on every
startup), but **user-authored** policies do not.

A stale `snake_case` policy silently changes meaning:

- an `invert: true` `attributeNames` denylist (e.g. `["name_locked", "status_message"]`) or an
  `invert: true` `attributes` policy (e.g. `{ realm_id: … }`) **fails open**: the camelCase
  attribute keys no longer match, so the deny never fires;
- a non-inverted `attributes` / attribute-mode `realmMatch` constraint **stops matching** (denying
  legitimate access, or silently dropping the realm constraint).

**Action:** after upgrading, re-save every custom (non-built-in) `attributeNames`, `attributes`, or
attribute-mode `realmMatch` policy (via `PUT /policies/:id`, the admin UI, or a provisioning
`replace`) using camelCase field references. Re-saving re-serializes the stored configuration under
the current contract and restores the intended decision.
:::

### Permission

Permission names are trimmed and lowercased, must be 3 to 128 characters long,
and accept `a-z`, `0-9`, `-`, `_`, `.`, and `:` (for example, `run:read` or
`agent:worker-1:approve`). Other entity names do not accept `:`.

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `description`, `displayName` |
| `relations`  | object             | `policies`: names of the policies to bind. `path` or `globalPath`: the [folder](#path) the permission is filed under |

::: danger Bind a policy to every permission

A permission with no policy bound to it is **unrestricted**: every check of it
passes, whether or not the caller was granted it. The forward-auth endpoint is
the exception: it always requires the grant.

A permission declared without `policies` gets `system.default`, which requires a
grant, only while [`core.permissionsDefaultPolicyAssignment`](./configuration-server-core.md)
is on. It is on by default, but deprecated and due for removal. With the option
off, the permission stays open.

So bind the policy yourself:

```yaml
permissions:
  - attributes:
      name: data_import
    relations:
      policies: [system.default]
```

A permission that names only policies of your own does not get `system.default`
in addition. List it as well if the permission should still require a grant.

:::

### Scope

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `description`, `displayName` |

### Role

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `description`, `displayName` |
| `relations`  | object             | See below                            |

**Role relations:**

| Field                          | Type       | Description                                                                          |
|--------------------------------|------------|--------------------------------------------------------------------------------------|
| `path`                             | `string`                | Full path of the [folder](#path) the role is filed under, in the realm of the role (a global folder for a global role). |
| `globalPath`                       | `string`                | Full path of a global folder, instead of `path`. |
| `globalPermissions`                | `string[]`              | Permission names to assign (global scope). `'*'` = all.                             |
| `globalPermissionsExcluded`         | `string[]`              | Permission names to exclude when using `'*'` wildcard in `globalPermissions`.        |
| `globalPermissionsDeclaredOnly`    | `boolean`               | Narrows the `'*'` wildcard to the global permissions the provisioning data declares. A permission created through the API is then bound only when it is named. |
| `globalPermissionsRealmScope`      | `string`                | Default `realmScope` (`own`, `ownOrNull`, `any`) stamped on each `globalPermissions` junction entry. |
| `globalPermissionsRealmScopeOverrides` | `Record<string, string[]>` | Per-permission `realmScope` overrides. Key = `realmScope` value, value = permission names. |
| `realmPermissions`                 | `string[]`              | Permission names to assign (realm scope). `'*'` = all.                              |
| `clientPermissions`                | `Record<string, string[]>` | Permissions owned by a client of the same realm. Key = client name, value = permission names. `'*'` = all. A realm role and a client's own role may both name any client of the realm. |

### Realm

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `description`, `displayName` |
| `relations`  | object             | See below                            |

A realm entry named `"*"` is a [wildcard](#realm-wildcard-name): its
relations apply to every realm, and it may carry nothing besides the name
and `relations`.

**Realm relations** (all optional):

| Field         | Type                          | Description                      |
|---------------|-------------------------------|----------------------------------|
| `policies`    | `PolicyProvisioning[]`        | Realm-scoped policies            |
| `permissions` | `PermissionProvisioning[]`    | Realm-scoped permissions         |
| `scopes`      | `ScopeProvisioning[]`         | Realm-scoped scopes              |
| `roles`       | `RoleProvisioning[]`          | Realm-scoped roles               |
| `paths`       | `PathProvisioning[]`          | [Folders](#path) of this realm   |
| `trustAnchors` | `TrustAnchorProvisioning[]`  | Trusted CAs of this realm        |
| `users`       | `UserProvisioning[]`          | Users in this realm              |
| `clients`     | `ClientProvisioning[]`        | OAuth2 clients in this realm     |

### Path

Paths are folders that organize users, clients, roles, permissions and
policies. An entry under a realm's `paths` is a folder of that realm. An entry
under the top-level `paths` is a global folder and must not name a `realmId`.
Folders carry no authorization: a folder grants nothing and restricts nothing.
See [Paths](../user/paths.md) for the concept.

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `path` (required), `displayName`, `description` |

A folder is declared by its **full path** (`sales/berlin`), not by a parent
reference, and the missing part of the chain is created along with it: `sales`
does not have to be declared before `sales/berlin`. Every segment uses the
usual name character set and is trimmed and lowercased, so `Sales/Berlin` is
stored as `sales/berlin`.

```yaml
realms:
  - attributes:
      name: acme
    relations:
      paths:
        - attributes:
            path: sales/berlin
            displayName: Berlin
        - attributes:
            path: engineering
      users:
        - attributes:
            name: alice
            password: replace-with-a-strong-secret
          relations:
            path: sales/berlin
      clients:
        - attributes:
            name: acme-app
            authMethod: none
          relations:
            path: engineering
```

A user, client, role, permission or policy entry names its folder under
`relations`, with at most one of two keys:

| Key          | Folder                                                          |
|--------------|-----------------------------------------------------------------|
| `path`       | In the realm of the row. For a global row, a global folder      |
| `globalPath` | Always a global folder                                          |

An entry that declares both fails the startup. When several files, or a
wildcard and an explicit realm entry, declare the same entity, the folder of
the later file (or of the explicit entry) wins, whichever of the two keys it
uses.

```yaml
paths:
  - attributes:
      path: forum
      displayName: Forum

roles:
  - attributes:
      name: forum.moderator
    relations:
      path: forum          # a global role, so the global folder

realms:
  - attributes:
      name: acme
    relations:
      clients:
        - attributes:
            name: acme-forum
            authMethod: none
          relations:
            globalPath: forum   # the global folder
            roles:
              - attributes:
                  name: forum.admin
                relations:
                  path: forum   # the folder `forum` of the realm acme
```

Folders are synchronized first, the global ones before everything else and a
realm's before its other entities, so a folder declared in the same file can be
referenced by all of them. A relation that names a folder no `paths` entry
declares creates it, missing parents included, so declaring a folder under
`paths` is only necessary to give it a display name or a description.

The folder follows the strategy of the entry that names it:

- `createOnly` leaves an existing row where it is filed, and creates no folder
  for it.
- `merge` and `replace` refile the row, `merge` even when the strategy's
  `attributes` list does not name `pathId`.
- A policy has no strategy. A declared folder is applied again on every start.

An entry that names no folder leaves a new row unfiled and an existing row where
it is, so a row filed by hand stays in its folder.

### Trust anchor

A [trust anchor](../user/trust-anchors.md) is a CA certificate one realm trusts,
and must be nested inside that realm.

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `certificate` (PEM, required to create or replace the anchor), `enabled` (`true` by default) |

The first certificate of `certificate` must be a CA certificate. An anchor is
identified by its name, and its certificate is immutable. Declaring another
certificate than the stored one has this effect:

- `merge` and `replace` fail the startup. A `merge` limited to other attributes
  (`attributes: [enabled]`) does not look at the certificate.
- `createOnly` keeps the stored anchor and logs a warning. The certificate
  identities that name the anchor, those of a new client included, are then tied
  to the **stored** CA, not to the one in the file.

Line endings and text around the certificate do not count as a difference. To
change a CA, declare a second anchor.

`absent` removes the anchor, and fails the startup while a certificate identity
still uses it. The removal runs last, and only when everything else of the realm
succeeded, so one file may take the identities away and remove the anchor in the
same start. See the [example](#change-a-ca) below.

### User

Users must be nested inside a realm.

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `email`, `password`, `active`, `displayName` |
| `relations`  | object             | See below                            |

If `email` is omitted, a placeholder is generated automatically.

`password` is the plaintext password or a bcrypt hash of it. A plaintext password is hashed before it
is stored, a bcrypt hash is stored as it is. With `merge` or `replace`, the stored hash is kept as long
as the declared password still matches it.

**User relations:**

| Field               | Type                       | Description                                                   |
|---------------------|----------------------------|---------------------------------------------------------------|
| `path`              | `string`                   | Full path of the [folder](#path) of this realm the user is filed under. The folder and its missing parents are created when the path does not exist yet. |
| `globalPath`        | `string`                   | Full path of a global folder, instead of `path`.             |
| `globalPermissions` | `string[]`                 | Global permission names. `'*'` = all.                        |
| `realmPermissions`  | `string[]`                 | Realm permission names. `'*'` = all.                         |
| `clientPermissions` | `Record<string, string[]>` | Key = client name, value = permission names. `'*'` = all.    |
| `globalRoles`       | `string[]`                 | Global role names. `'*'` = all.                              |
| `realmRoles`        | `string[]`                 | Realm role names. `'*'` = all.                               |
| `clientRoles`       | `Record<string, string[]>` | Key = client name, value = role names. `'*'` = all.          |

### Realm and client policies

A realm entry and a client entry may each carry `policies` under `relations`,
using the same shape as a global [policy](#policy). A client-owned policy can
be referenced only by that client's own permissions, grants and access policy,
and is removed with the client.

```yaml
realms:
  - attributes:
      name: acme
    relations:
      clients:
        - attributes:
            name: acme-app
          relations:
            policies:
              - attributes:
                  name: acme-app-realm
                  type: realmMatch
                extraAttributes:
                  attributeName:
                    - realmId
            permissions:
              - attributes:
                  name: acme_app_report
                relations:
                  policies: [acme-app-realm]
```

A permission's `policies: [name]` resolves in the permission's own client
first, then in its realm, then among the global policies. A name that exists
only in another realm is not found and fails startup. Policies are synchronized
before the permissions of the same entry.

### Client

Clients (OAuth2 applications) must be nested inside a realm.

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `name` (required), `authMethod`, `tokenBindingMethod`, `secret`, `secretHashed`, `secretEncrypted`, `displayName`, `redirectUri`, `grantTypes` |
| `relations`  | object             | See below                            |

A client with `authMethod: secret` declares its `secret` in the file. With
`secretHashed: true` the value is either the plaintext, which is hashed before
it is stored, or an already bcrypt-hashed value, which is kept as it is, so a
file under version control does not have to hold the plaintext. Without the
flag the secret is stored as written and stays readable through the API.
With `secretEncrypted: true` the value is either the plaintext, which is
encrypted under the realm's encryption key before it is stored, or a value
that already is such a cipher blob (`v1.<key id>.<payload>`), which is kept as
it is; the secret stays readable through the API for a permitted reader.
Declaring both flags fails the startup.

`grantTypes` restricts the OAuth2 grants the client may use, as a space- or
comma-separated list. Omitted or `null` allows every grant except the device
grant and the token exchange grant:

| Value | Grant |
|---|---|
| `authorization_code` | Authorization code flow (`/authorize` + `/token`) |
| `refresh_token` | Refresh token rotation |
| `client_credentials` | Machine-to-machine |
| `password` | Resource owner password credentials |
| `urn:ietf:params:oauth:grant-type:device_code` | [Device authorization grant](../development/api-oauth2.md#_8-device-authorization-grant-rfc-8628) |
| `urn:ietf:params:oauth:grant-type:token-exchange` | [Token exchange](../user/token-exchange.md) |

The device and token exchange grants are opt-in: a client uses one only while
its URN is listed, and an omitted `grantTypes` enables neither. A CLI or a TV application is
declared with the URN and the scopes it may be granted:

```yaml
realms:
  - attributes:
      name: acme
    relations:
      clients:
        - attributes:
            name: acme-cli
            authMethod: none
            grantTypes: urn:ietf:params:oauth:grant-type:device_code refresh_token
          relations:
            globalScopes:
              - global
              - openid
```

**Client relations:**

| Field               | Type                          | Description                                              |
|---------------------|-------------------------------|----------------------------------------------------------|
| `path`              | `string`                      | Full path of the [folder](#path) of this realm the client is filed under. The folder and its missing parents are created when the path does not exist yet. |
| `globalPath`        | `string`                      | Full path of a global folder, instead of `path`.         |
| `permissions`       | `PermissionProvisioning[]`    | Define new client-scoped permissions                     |
| `roles`             | `RoleProvisioning[]`          | Define new client-scoped roles                           |
| `globalPermissions` | `string[]`                    | Assign global permissions. `'*'` = all.                 |
| `realmPermissions`  | `string[]`                    | Assign realm permissions. `'*'` = all.                  |
| `clientPermissions` | `Record<string, string[]>`    | Assign permissions owned by a client of the same realm. Key = client name, value = permission names. `'*'` = all. |
| `globalRoles`       | `string[]`                    | Assign global roles. `'*'` = all.                       |
| `realmRoles`        | `string[]`                    | Assign realm roles. `'*'` = all.                        |
| `clientRoles`       | `Record<string, string[]>`    | Assign roles owned by a client of the same realm. Key = client name, value = role names. `'*'` = all. |
| `globalScopes`      | `string[]`                    | Assign global scopes. `'*'` = all.                      |
| `realmScopes`       | `string[]`                    | Assign realm scopes. `'*'` = all.                       |
| `tokenExchangeCapabilities` | `TokenExchangeCapabilityProvisioning[]` | Define what the client may delegate through [token exchange](../user/token-exchange.md). See below. |
| `certificateIdentities` | `CertificateIdentityProvisioning[]` | Define the certificates the client is recognised by. See [Certificate identity](#certificate-identity). |

A token exchange capability belongs to its client and is identified by its
`audience`, so there is one per client and audience. Each entry takes its own
`strategy`, which also applies when the client itself is left alone by
`createOnly`. `attributes` takes `audience` (always required), `value` and
`maxAge` (required to create or replace a capability) and `realmScope` (`own`
by default). The client also has to list the grant:

```yaml
realms:
  - attributes:
      name: master
    relations:
      clients:
        - attributes:
            name: hub-core
            authMethod: secret
            secret: change-me
            secretHashed: true
            grantTypes: client_credentials urn:ietf:params:oauth:grant-type:token-exchange
          relations:
            tokenExchangeCapabilities:
              - strategy:
                  type: merge
                attributes:
                  audience: storage
                  value: bucket:read bucket-file
                  maxAge: 3600
                  realmScope: any
```

Assigned scopes are what the authorization endpoint grants the client. A client
with none of them can only be authorized for requests that include the `global`
scope.

The permissions and roles a client defines apply to a user only through that
client's tokens. Through a token issued to another client they are withheld,
including the global permissions a client-scoped role carries. Requests without
a token issued to a client (Basic authentication, a password grant without a
client, the served console's session cookie) are not narrowed.

### Certificate identity

A [certificate identity](../user/client-certificates.md#certificate-identities-a-ca-and-a-name)
says by which certificate a client with `authMethod: tls` is recognised: a trust
anchor of its realm, a type and a value. It must be nested
inside a client, under `certificateIdentities`.

| Field        | Type               | Description                          |
|--------------|--------------------|--------------------------------------|
| `strategy`   | `Strategy`         | Sync strategy (optional)             |
| `attributes` | object             | `trustAnchor` (required): the name of a trust anchor of the same realm. `type` (required): `subject`, `dns` or `uri`. `value` (required): what the certificate carries, see below |

| `type`    | `value`                                                       | Example |
|-----------|---------------------------------------------------------------|---------|
| `subject` | The whole subject of the certificate                          | `CN=etl, O=Example` |
| `dns`     | One DNS name of the subject alternative names, no wildcard    | `etl.example.com` |
| `uri`     | One URI of the subject alternative names, case sensitive      | `spiffe://example.org/ns/prod/sa/etl` |

A certificate in place of the value is not supported in files.

A **subject** is stored in the form the certificate has, so `CN=etl,O=Example` and
`CN=etl, O=Example` are the same. Order and letter case count, and the order is
the one of the certificate itself. NGINX's `$ssl_client_s_dn` lists the parts in
reverse, so do not copy the subject from there. This command prints a subject
that can be used as it is:

```shell
openssl x509 -in client.crt -noout -subject \
    -nameopt esc_2253,esc_ctrl,utf8,sep_comma_plus_space,oid | sed 's/^subject= *//'
```

It names the parts by number (`2.5.4.3=etl` is `CN=etl`), which covers the ones
OpenSSL and Authup name differently. Authup stores the usual names.
In YAML put the value in single quotes (a `'` inside is written twice), so that a
` #` or `: ` in it is not read as YAML.

This command lists the **DNS names** and **URIs** of a certificate, as
`DNS:etl.example.com` and `URI:spiffe://example.org/ns/prod/sa/etl`. The value is
the part behind `DNS:` or `URI:`:

```shell
openssl x509 -in client.crt -noout -ext subjectAltName
```

It needs OpenSSL 1.1.1 or later. The `openssl` that comes with macOS is LibreSSL
and does not know `-ext`; use `openssl x509 -in client.crt -noout -text` there
and look for `Subject Alternative Name`.

The URI `urn:authup:client:<client-uuid>` needs no entry: a client without a
certificate identity is recognised by it, below any trusted CA of its realm.
Declare it only to pin it to one CA.

Such an entry names one client that already exists, since Authup assigns the uuid
when it creates the client. The startup therefore fails, before anything is
written, when the entry stands

- in the [wildcard entry](#realm-wildcard-name), where every realm has a client
  with a uuid of its own, or
- under a client whose strategy is `createOnly` or not set, since a new client
  gets another uuid and an existing one is left alone.

Declare it in the entry of the realm, with `merge` on the existing client, or add
it in the admin console. With another uuid than the client's the startup fails
before any identity is removed.

An identity is its anchor, type and value, so an existing one is left alone by
every strategy except `absent`, which removes it. To add one, the trust anchor
must exist and no other client may have the value for the same anchor and type;
otherwise the startup fails. An `absent` entry that matches no identity of the
client does nothing.

Identities are removed only once everything else of the realm succeeded, right
before the trust anchors declared `absent`. A start that fails before, for
example because of a misspelled anchor name or a user that cannot be saved,
leaves the old ones in place. Declaring one identity of a client both `absent`
and present in the same file fails the startup, and so do these two, before any
identity is removed:

- two clients that are to take over the same value from a third one,
- a trust anchor declared `absent` that an identity would still use afterwards.

A client declared `absent` is the exception: it is removed at once, together
with its identities.

A value may move from one client to another in one file. It is then added right
after it is removed, and so is one that differs from the old value in letter
case only. When a start fails before these steps, the value stays with the old
client. When the database fails between them, or a request takes the value or
deletes the trust anchor at that moment, the value does not reach the new client.
The next start completes the move if the value is still free, but a new client
that the failed start created with `createOnly` needs `merge` for that. A client
left without any identity is recognised by its URI SAN until then.

Identities follow the client's strategy like its role and permission assignments:
under `createOnly` they are applied only by the start that creates the client.
That also holds when that start fails because of an identity: the client exists
by then, so correct the file and declare `merge` on the client to apply them.
Until then the client has no identity and is recognised by its URI SAN.

A complete example: a trusted CA, a permission, and a client that is recognised
by its certificate and holds the permission. It is what an API needs to be
[protected with client certificates](./nginx.md#protect-an-api-with-client-certificates).

```yaml
permissions:
  - attributes:
      name: data_import
    relations:
      # without a policy the permission is open to everyone elsewhere in Authup
      policies: [system.default]

realms:
  - attributes:
      name: master
    relations:
      trustAnchors:
        - attributes:
            name: partner-ca
            certificate: |
              -----BEGIN CERTIFICATE-----
              MIIB...
              -----END CERTIFICATE-----
      clients:
        - attributes:
            name: etl-job
            authMethod: tls
          relations:
            globalPermissions:
              - data_import
            certificateIdentities:
              - attributes:
                  trustAnchor: partner-ca
                  type: subject
                  value: CN=etl, O=Example
```

#### Change a CA

First add the new anchor and an identity for it, and roll out the new
certificates. Then remove the old identity and the old anchor, which one start
does together. The client needs `merge`, since `createOnly` leaves the
identities of an existing client alone:

```yaml
realms:
  - attributes:
      name: master
    relations:
      trustAnchors:
        - attributes:
            name: partner-ca
          strategy:
            type: absent
        - attributes:
            name: partner-ca-2
            certificate: |
              -----BEGIN CERTIFICATE-----
              MIIB...
              -----END CERTIFICATE-----
      clients:
        - attributes:
            name: etl-job
            authMethod: tls
          strategy:
            type: merge
          relations:
            certificateIdentities:
              - attributes:
                  trustAnchor: partner-ca
                  type: subject
                  value: CN=etl, O=Example
                strategy:
                  type: absent
              - attributes:
                  trustAnchor: partner-ca-2
                  type: subject
                  value: CN=etl, O=Example
```

## Strategies

Each entity can declare a `strategy` that controls how it is synchronized on startup.
If omitted, `createOnly` is used by default.

### `createOnly` (default)

Creates the entity if it does not exist. Does nothing if it already exists.

For a user, a client or a role that includes its bindings: the roles,
permissions, scopes and certificate identities it declares are bound only when the entry creates the
row, and a row that already exists (created through the API, registration or an
earlier boot) receives none of them. Declare `merge` to bind them onto an
existing row, which also re-asserts them on every boot. A built-in client
(`admin-console`, `account-console`) or role (`admin`, `realm_admin`) is the
exception: only provisioning writes one, so its declared bindings are applied
under `createOnly` too.

```yaml
strategy:
  type: createOnly
```

### `merge`

Updates an existing entity. Optionally restrict which attributes are updated.

```yaml
# Update all attributes
strategy:
  type: merge

# Update only specific attributes
strategy:
  type: merge
  attributes:
    - description
    - displayName
```

### `replace`

Completely replaces the existing entity with the provisioned data.

```yaml
strategy:
  type: replace
```

### `absent`

Ensures the entity does **not** exist. If found, it is deleted.

```yaml
strategy:
  type: absent
```

## Wildcards

Use `'*'` in permission or role name arrays to assign **all** matching entities in that scope.

```yaml
roles:
  - attributes:
      name: superadmin
    relations:
      globalPermissions:
        - '*'       # assigns every global permission
      realmPermissions:
        - '*'       # assigns every permission in the same realm
```

Use `globalPermissionsExcluded` to exclude specific permissions from a wildcard,
`globalPermissionsRealmScope` to set the default junction `realmScope`,
and `globalPermissionsRealmScopeOverrides` to override the scope for specific permissions:

```typescript
roles: [
    {
        attributes: { name: 'realm_admin', builtIn: true },
        relations: {
            globalPermissions: ['*'],
            globalPermissionsExcluded: ['realm_create', 'realm_update', 'realm_delete'],
            globalPermissionsRealmScope: 'own',
            globalPermissionsRealmScopeOverrides: {
                ownOrNull: [
                    'role_read', 'permission_read', 'scope_read', 'policy_read',
                ],
            },
        },
    },
],
```

This creates a `realm_admin` role that:
- Has all permissions except realm management
- Defaults to `system.realm-or-global`: can read global entities and assign them to own-realm entities
- Overrides to `system.realm-bound` for entity CUD: cannot create/modify/delete global roles, permissions, or scopes

### Limiting what `realm_admin` receives

The built-in `realm_admin` role is declared with `globalPermissions: ['*']` and
`globalPermissionsDeclaredOnly: true`. A start therefore binds it to the
built-in permissions and to every global permission a provisioning file
declares, and to none that only exists because it was created through the API.
A permission created through the API is bound once a file declares its name,
and a binding that already exists is kept: the wildcard adds bindings and takes
none away.

A file that declares `realm_admin` again is merged with the built-in
declaration, so it only names what differs:

```yaml
permissions:
  - attributes:
      name: catalog_manage
  - attributes:
      name: document_update

roles:
  - attributes:
      name: realm_admin
    relations:
      globalPermissionsExcluded:
        - catalog_manage          # never held by realm_admin
      globalPermissionsRealmScopeOverrides:
        own:
          - document_update       # own realm only, no global rows
```

Both keys are applied to a binding that already exists: an excluded permission
is taken away from the role on the next start, and a permission named in
`globalPermissionsRealmScopeOverrides` gets the reach declared there, also when
the wildcard would not bind that permission. An exclusion names permissions;
`'*'` is refused there. This
holds for every role whose relations are applied (see
[Strategies](#strategies)), not only for `realm_admin`. A binding that no key
names is left as it is.

## Merging Behavior

When multiple provisioning files (or sources) define the same entity, the **last one wins**.
Entity identity is determined by the composite key: `name` + `realmId` + `clientId`
(a token exchange capability uses its `audience` in place of `name`, a certificate identity
its `trustAnchor`, `type` and `value`).

The built-in defaults are always loaded first, so your files can override default entities
using the `merge` or `replace` strategy.

## Processing Order

Entities are synchronized in dependency order:

1. Paths (global folders)
2. Policies (global)
3. Permissions (global)
4. Roles (global, with permission assignments)
5. Scopes (global)
6. Realms, then for each realm:
   1. Paths (folders of the realm)
   2. Scopes (realm-scoped)
   3. Policies (realm-scoped)
   4. Permissions (realm-scoped)
   5. Roles (realm-scoped)
   6. Trust anchors
   7. Clients (with nested policies, then permissions/roles)
   8. Users
   9. The permission, role and scope assignments of every role, client and user above,
      and the certificate identities of the clients
   10. The removal of trust anchors declared `absent`

Within a realm, an assignment may name any entity of the same realm, wherever the file
declares it: assignments are made once every entity of the realm exists. Global entities
are synchronized before the realms, so a realm entity may name any of them.
