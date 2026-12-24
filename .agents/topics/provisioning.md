# Provisioning

Loaded on demand, not imported by CLAUDE.md. Read it before changing this area.

## Provisioning Architecture

Provisioning declaratively synchronizes entities into the database on startup.
Core logic lives in `core/provisioning/`, wiring in `app/modules/provisioning/`.

### Layers

- **`core/provisioning/entities/`**: what can be provisioned, plus validators.
  A client declares `permissions` / `roles` (define new client-scoped ones) and
  `globalPermissions` / `realmPermissions` / `globalRoles` / `realmRoles` /
  `globalScopes` / `realmScopes` (assign existing; each lands in its junction).
  `clientPermissions` / `clientRoles` (users and clients) and a role's
  `clientPermissions` are keyed by client name and reach any client of the
  same realm (#3869), at the junction's default reach. A client-owned row
  carries its client's realm. Its lookup tries that realm first and falls back
  to a realm-less row of the client (`findOwnedEntity`), which is then given
  the realm together with every row referring to it
  (`IProvisioningRealmRepairer`, references first so an interrupted repair is
  found again). A realm row always wins: the two may coexist.
- **`core/provisioning/strategy/`**: `createOnly`, `merge`, `replace`,
  `absent`.
- **`core/provisioning/synchronizer/`**: `ProvisioningEntityResolver<T>`
  (name resolution with wildcards; the client dimension is always pinned so a
  client-ownable entity never resolves another owner's rows, and entities with
  no client column opt out via `{ clientScoped: false }`),
  `ProvisioningJunctionSynchronizer<T>`, and one synchronizer per entity.
- **`app/modules/provisioning/sources/`**: `default` (built-ins), `file`
  (`.json`, `.yaml`, `.ts`, `.js`), `composite`.
- **The composite source DEEP-MERGES colliding entries** (key
  `name:realmId:clientId`, a nameless entry keying on its `path`, its
  `audience`, or its trust anchor, type and value), never replaces wholesale: a
  mounted file declaring the master realm to add one client must not displace
  the default source's admin user and `system` client relations. Later source
  wins per scalar;
  relation lists union (entity lists recurse by key, scalar lists dedup); a
  later `relations.path` or `globalPath` replaces whichever of the two the
  earlier entry used, since a file declaring both is refused;
  policy `extraAttributes` merge per key with the later source winning (they
  are configuration, not a set); `strategy` is replaced only when the later
  entry carries one. `CompositeProvisioningSource.merge` lists the root keys by
  hand: a root key missing there is dropped silently.

### File-Source Validation (`ValidatorGroup.PROVISIONING`)

- Only the FILE source validates; default and programmatic sources are
  code-built, which is why `BaseProvisioningSynchronizer.canonicalizeName`
  stays as defense in depth.
- `FileProvisioningSource` runs `RootProvisioningValidator` with
  `ValidatorGroup.PROVISIONING` and USES the validated output. Every entity
  list is validup's `arrayOf` over the entity validator
  (`createProvisioningEntitiesValidator`, `core/provisioning/entities/utils.ts`),
  under `withGroup`, so the group holds whatever the parent run carries.
- In the core-kit validators, identifier fields are mounted
  `[CREATE, PROVISIONING]`; `builtIn` is mounted ONLY under PROVISIONING (no
  HTTP service runs that group); `user.email` is optional under PROVISIONING
  (the synchronizer backfills a placeholder).
- Invalid entities fail the boot before anything synchronizes; unmounted keys
  are stripped; top-level `policies` go through `PolicyProvisioningValidator`.
- A failure is rethrown with the file path and every leaf issue
  (`flattenIssueItems`) as `<path>: <message>`; the raw validup message names neither.
- `CLIENT_RESERVED_NAMES` (`system`, `admin-console`, `account-console`) is an
  API-path guard (`ClientService.save`) and NOT enforced for explicit realm
  blocks. A WILDCARD realm entry rejects reserved names at load: a template in
  every realm would fight the system-client MERGE on every boot.

### Synchronization Order

`ProvisionerModule` runs `GraphProvisioningSynchronizer`, then the deprecated,
config-gated `assignDefaultPolicy` backfill.

- Graph: paths (global folders), policies, permissions, roles, scopes, realms.
- Per realm (`RealmProvisioningSynchronizer`): paths, scopes, policies,
  permissions, roles, trust anchors, clients (with their own policies, then
  permissions and roles), users, then every relation binding (#3854), then
  trust anchors declared `absent` (one still in use is refused). **Additions
  before removals**: a removal of `absent` identities or anchors goes through
  the context's `finalize`, which runs only when nothing of the realm failed.
  Otherwise a typo takes the old CA away and leaves the client on the URI SAN
  rule. What is known to fail there (two additions waiting for one row, an
  anchor that stays in use) is refused before it is queued. So a check of an
  identity that needs the client's id (`assertCertificateValueOwner`) belongs
  with the additions.
  A `urn:authup:client:` identity that can never apply (wildcard entry, or a
  `createOnly` client) is refused before anything is written. The synchronizers queue their junction
  writes on the `ProvisioningSynchronizeContext` the realm hands down, so a
  relation resolves whatever order the file declares its ends in; binding
  inline made a client's realm permissions miss on the first boot, which
  `createOnly` never repaired. Every queued binding runs even when one fails
  and the first error fails the pass afterwards: an entity created on this
  pass is never bound by a later `createOnly` one. Called without a context
  (the graph level), a synchronizer binds inline. A folder relation is always
  resolved inline, so paths come first at both levels (topics/paths.md).

### Concurrent boots: the provisioning lock (issue #3356)

`ProvisionerModule.setup` holds a deployment-wide mutex around the whole pass
(typeorm-extension's `withDatabaseLock`, name `PROVISIONING_DATABASE_LOCK` in
`app/modules/provisioning/constants.ts`). `DatabaseModule.migrate` holds
`MIGRATION_DATABASE_LOCK` around a boot-time migration run. Both pass
`DATABASE_LOCK_OPTIONS` (`app/modules/database/constants.ts`: 60s timeout,
`strict: false`).

- **Lock names must stay stable across releases**: a renamed lock is a
  different mutex, so an outgoing and an incoming replica would not exclude
  each other.
- **Why one mutex rather than catching duplicate-key errors per write site:**
  global `auth_permissions` / `auth_roles` / `auth_scopes` / `auth_policies` /
  `auth_paths` rows are unique over tuples with a nullable column, and all
  three dialects treat NULLs as distinct, so two booting replicas both insert
  with no error to catch at the unique key. The #3559 coalesced index now
  refuses that duplicate on mysql/postgres, which turns it into a failed boot;
  the lock is what keeps replicas from racing at all.
- The lock is SESSION-scoped, so each call site owns a dedicated query runner
  for its lifetime, released in a `finally`. Never use `dataSource.query()`
  for it (acquire and release land on different pooled connections).
- On better-sqlite3 the callback runs unlocked (`strict: false`): one database
  file per container, no second replica.
- A timeout throws `DatabaseLockError` and fails the boot rather than
  proceeding unlocked. Boot stays fatal: a replica without the master realm,
  admin user or permission catalogue passes a health check while being
  useless.
- Residuals: the lock serializes boot against boot, not against a live
  `POST /realms` running the same realm provisioners (the request side logs
  and degrades; the boot-side backfill can abort and the restart reconciles).
  `RealmService.save` runs no `checkUniqueness`, so two concurrent
  `POST /realms` with one name give the loser a 500, not a 409.

### Wildcard Realm Entry (`realms[].attributes.name: "*"`)

A realm entry named the literal `*` (`REALM_WILDCARD_NAME`) is a SELECTOR: its
relations are ensured in EVERY realm, existing at boot and new at creation
(e.g. a downstream login client, or a wildcard user with
`globalRoles: [realm_admin]`, #2927). In YAML it must be quoted (`"*"`), since
a bare `*` is an alias token.

- **Relations only.** Realm-level attributes and `strategy` are rejected
  (`RealmWildcardProvisioningValidator`); a partial pattern like `tenant-*`
  fails the ordinary name check. Child strategies keep the full vocabulary.
  `createOnly` binds a user's or client's declared roles, permissions,
  scopes and certificate identities only on the pass that creates it, except a
  `builtIn` client (only provisioning writes it, so system clients stay
  extendable).
- **Expansion.** `ProvisionerModule.setup` folds the wildcard entries (shared
  helpers in `core/provisioning/merge/`) and deep-merges the result UNDER every
  explicit realm entry, with the composite-source rules (explicit wins). A
  sequential run-after was rejected: `createOnly` is first-writer-wins and
  `merge` last-writer-wins, so no ordering satisfies "explicit wins" for both.
  Realms without an explicit entry get it from the startup backfill; realms
  created at runtime get it from `WildcardRealmProvisioner`
  (`ProvisioningInjectionKey.WildcardRealmProvisioner`), resolved lazily by
  `LazyWildcardRealmProvisioner` since HTTP has no boot-order dependency on
  provisioning.
- **Clone per realm (load-bearing).** `RealmProvisioningSynchronizer` MUTATES
  its input (realmId stamping; `replace` writes resolved ids back), so the
  entry is deep-cloned per realm. A shared object leaks one realm's ids into the
  next realm's sync.
- **`IRealmProvisioner` seam** (`core/provisioning/types.ts`): `RealmService`
  takes `realmProvisioners` in the order system clients, keys, wildcard, each
  wrapped never-fail. `ISystemClientProvisioner` and `IKeyProvisioner` extend
  it.
- Authup declares nothing through the wildcard: product infrastructure is
  code-owned (MERGE-reasserted), template data operator-owned (`createOnly`,
  admin edits survive).

### What `realm_admin` receives (#4191)

The default source declares it with `globalPermissions: ['*']` plus
`globalPermissionsDeclaredOnly`, which narrows `*` to the global permission
names of the merged provisioning data (`declaredGlobalPermissions`, handed to
the role synchronizer by `ProvisionerModule`). A global permission created
through the API is therefore bound by its creator, never by a boot, which is
also what `PermissionService.assignToRealmAdminRoles` does on create. A
permission-side flag was rejected: the rule would spread over every entry and
need a column for the API path. `globalPermissionsExclude` removes an existing
binding and a `globalPermissionsRealmScopeOverrides` name rewrites its reach;
the role's default reach is never reasserted, so a binding no key names keeps
what an administrator set.

## Provisioning Permissions With Policies

`PermissionProvisioningEntity.relations.policies` lists policy names attached
through `auth_permission_policies`. The default source uses it to bind
`system.default` plus an optional `ATTRIBUTE_NAMES` policy, e.g.
`CLIENT_SELF_MANAGE` gets `[SystemPolicyName.DEFAULT,
SystemPolicyName.CLIENT_NAMES_SELF_MANAGE]`.

`PermissionProvisioningSynchronizer.synchronizePolicies()` is idempotent. It
throws when a named policy is not provisioned, and when relations are declared
but the synchronizer was built without `policyRepository` /
`permissionPolicyRepository`.

`policies` on client and realm entries go through `synchronizeOwned`, never `synchronizeMany` (its top-level prune assumes the complete global set); a top-level policy naming a `clientId` is refused. A permission's `policies: [name]` resolves in its client, then its realm, then global; a role's `globalPermissionsPolicy` only to the global row.
