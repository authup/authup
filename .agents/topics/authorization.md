# Authorization: policies, catalog, batch check, grants

Loaded on demand, not imported by CLAUDE.md. Read it before changing this area.

## Policy-Permission Model (n:m)

Permissions reference policies through a junction table (`auth_permission_policies`), not a direct FK. Each permission has a `decisionStrategy` (default: `unanimous`) controlling how multiple policies are combined.

A client-owned policy is referenced only by rows of its own client (its tree, permission-policy links, grant narrowing, access policy), because deleting the client would otherwise cut a foreign link and silently widen a composite, permission or grant (#3769).

### Evaluation Layers

```
Layer 1: Permission-level policies (from auth_permission_policies)
  └── system.default (composite, UNANIMOUS)
        ├── system.identity
        └── system.permission_binding   (also enforces the realmScope enum + Layer-2 policy)

Layer 2: per-grant junction (from role-permission.policyId + realmScope, etc.)
  ├── realmScope enum  (coarse realm reach: own / ownOrNull / any)
  └── policyId policy  (optional additional ATTRIBUTES/IDENTITY restriction)
```

- Both layers must pass. Layer 1 runs in `PermissionEvaluator` (`@authup/access`).
- `system.permission_binding` is evaluated by `PermissionBindingPolicyEvaluator`
  (`@authup/access`, the default evaluator of `PERMISSION_BINDING`). It evaluates the per-grant disjunction: access iff some
  grant passes BOTH its `realmScope` match against the resource realm AND its own `policyId`
  policy (see realms.md -> *Realm reach is a coarse `realmScope` enum on the grant*).
- There are no realm baseline policies (`system.realm-match` / `-bound` / `-or-global`); the
  enum replaced them. The `REALM_MATCH` policy type remains for operator-authored policies.

### The authorization catalog (`GET /authorization`) and the introspected grants

Authorization reaches a consumer as three inputs: the identity-free catalog, the grants and
the identity (both from the introspection).

**The catalog** (`adapters/http/controllers/workflows/authorization/`, `Cache-Control:
private, no-cache`) is `AuthorizationCatalog` (`@authup/access`, with its zod schema):
every definition as `{ name, realmId, clientId, decisionStrategy, policies }` and each
policy tree once under `policies`, keyed by id. camelCase (#3769); the schema refuses the
old snake_case shape. It is an upper bound on what may be asked, not an entitlement.

- **Gate = the gate of `GET /permissions`**: `ForceLoggedIn`, then `preEvaluateOneOf` over
  `PERMISSION_READ` / `_UPDATE` / `_DELETE` (403 `permission_evaluation_failed`). Then every
  row is checked against the caller's realm reach (#3593), or this route bypasses the
  narrowing `GET /permissions` and `GET /policies` apply.
- **Reach withholds configuration, never an entry.** A definition out of reach travels with
  `policies: null`; a tree out of reach travels as `AUTHORIZATION_POLICY_WITHHELD_TYPE`, a
  node no consumer can project, so a consumer keeps a grant of it as a term that cannot be
  evaluated. An ABSENT definition must mean
  exactly one thing: the consumer's copy is stale. Accepted cost: a foreign realm's
  identifier tuples and policy ids still travel. Re-open if the tuple ever carries more.
- The reach test asks about the realm only. A read grant restricted by an ATTRIBUTES
  junction policy has no row to evaluate, so it denies; feeding it a synthetic row would
  widen (a missing key neutral-passes).
- **A caller reaching no definition gets 403 `permission_denied`**, not an all-deny
  document, which would read as authoritative. Default junction reach `own` excludes the
  global built-in rows, so `ownOrNull` is the practical floor for this route.
- **Who reads which route depends on the caller kind.** A resource server reads the catalog
  with its own client credential (one `client-permission` row) and fails closed without it.
  A browser client reads `POST /authorization/check` only: as a public client acting as the
  actor, the catalog gate is unsatisfiable for it, and gating by "does this user hold the
  permission family" made the console's source differ per user. The kit store does not
  consult the catalog even as a fallback (both routes ship together, so a fallback is
  unreachable). Below both is the name-only view for a server predating them: coarser
  (ignores reach and junction policies), kept because console gating is advisory. A
  resource server never uses it.
- A tree node is the output of its type's validator (`projectAuthorizationPolicy`), so
  entity columns never travel and server projection equals consumer validation.
- `buildAuthorizationCatalog` (`core/authorization/`) reads definitions
  (`IAuthorizationCatalogRepository.findDefinitions`) plus every grant-referenced tree
  (`findGrantPolicies`). `findDefinitions` throws `InternalError` when a junction row names
  a tree it cannot load (#3634): served without it, the restriction would vanish. Only that
  read throws.
- **A policy in use cannot be deleted**: detached, it widens what it narrowed. While a grant
  (`policyId`), a permission binding or a client access gate names any policy of the subtree,
  `PolicyService.delete` answers 409. The grant and gate FKs are `ON DELETE RESTRICT`, so no
  other path can detach one; a realm delete first releases its own policies
  (`detachRealmPolicies`, every dialect), since mysql checks `RESTRICT` row by row inside the
  cascade and sqlite the moment the policy row goes.
- A tree failing projection is warned about: a definition keeps its entry with
  `policies: null`; a grant tree travels as its partial projection
  (`projectAuthorizationPolicyPartially`: only the subtree that cannot be projected is the
  withheld node, the composite around it keeps deciding) and the introspection keeps its
  grants, so a consumer settles them exactly as the server does (#3823). A tree out of
  REACH still travels as one withheld node (fail-closed: its configuration must not travel).
  Dropped, an inverted binding check passed on the consumer alone. Only a grant tree
  without an id is dropped, with its grants: it has nothing to be named by.

**Caching (#3599, #3688).** The document is per caller and not cached; `findDefinitions`
and `findGrantPolicies` are identity-free and sit in the tagged read cache
(`PermissionDatabaseProvider` through `QueryCache`), shared by both authorization routes.
Staleness turns a `POST /permissions` into a stale-catalog refetch that ends in deny-all, so
invalidation is load-bearing:

- Both entries carry the collection tag of every schema the reads derive from (`CATALOG_TAGS`:
  permissions, permission policies, policies, policy attributes and the role/user/client
  permission junctions). `CacheInvalidationSubscriber` bumps them after the outermost commit,
  `onDelete` cascades included, so a realm or client delete reaches them. A
  read that derives from another table adds its tag there.
- A stored value counts only while none of its tags moved since its read started, so a read
  that straddles a commit is never served. The by-id principal reads (`client`, `user`,
  trusted for `active`), the owned role and permission lists of a user, client or role, and
  the covering consent read ride the same cache and the same rule, since a stale value would
  re-activate a principal or restore a revoked grant.
- A read inside an open transaction bypasses the cache (`QueryCache`): a rollback bumps
  nothing, so an uncommitted row must never be stored.
- The TTL (`TAGGED_CACHE_TTL`, 60 s) is the only backstop for raw SQL, which fires no
  subscriber. A bump that fails (Redis down at commit) stays pending in this process's
  `TaggedCache` (`pendingInvalidations`), which serves and stores no value carrying the tag
  and replays the bump; other replicas sharing the Redis serve the stale entry until the
  replay lands or the entry lapses.
- Trees are cached normalized (once, not per definition) and reassembled on read, which is
  where a missing tree still throws. Every hit is a copy (JSON on Redis, a clone in the
  memory driver), because the memory driver would otherwise hand out the stored reference.
  No built-in evaluator writes into the policy it is handed (#3817).
- Invariants of every cached read:
  - A hit is a plain object, never an entity instance: never hand it to `save`, `merge`
    or `remove`.
  - A new cached read passes the manager it reads through, so a read on a transactional
    manager bypasses the cache.
  - A write without a primary key (criteria `update` / `delete`) bumps the collection tag
    alone; a reader carrying only scoped or record tags is not reached by it.
  - The reader and the invalidation subscriber spell a scoped uuid value through one
    normalizer (`QUERY_CACHE_SCOPED_VALUE_NORMALIZER`), so a row written in any case reaches
    the reads scoped to its lower-case id. Hand both sides the same function.
  - The consent covering tag is spelled by hand and is bumped only while `clientId` leads
    an index of the consent schema.
- Rejected: narrowing query parameters on the route (reach narrowing already decides; the
  document is near constant-size).

**The grants** ride the introspection as `permissions` on `POST /token/introspect` and
`GET /sessions/@me/introspect`: one entry per junction row (`name`, `realm_id`,
`client_id`, `realm_scope`, junction policy ids), snake_case because it rides an RFC 7662
response. `resolveIntrospectionSubject` (`core/oauth2/introspection/`) is the one owner, so
the endpoints cannot drift.

- The projection is `getForToken` for the DESCRIBED token (the introspected one on POST,
  the request's own on GET), exactly what a request with it evaluates.
- A token whose `scope` lacks `global` reports an EMPTY list (#3749), matching the request
  path (`useRequestPolicyGrants`, #3723). Rejected: reporting the full set and leaving the
  scope rule to consumers (a consumer forgetting it allows what the server denies).
- No foreign-subject form exists; an admin lens over another identity needs its own gate.
- Without `global` the own-ACCOUNT shortcuts deny too (403, lists included): the own-row
  branches of sessions, session tokens, consents, linked accounts, events and authenticators
  ask `mayActOnOwnAccount` over `ActorContext.scopeRestricted`, and the link routes carry
  `ForceGlobalScopeMiddleware`. Deliberately open: the own user and client record reads,
  `/userinfo`, and `GET /sessions/@me/introspect` (it describes the request's own token) (#4199).

**`createAuthorizationEvaluator({ catalog, grants?, identity? }, { validators?, evaluators? })`**
rebuilds the server's raw `Grant` model and runs the same aggregation and
evaluators, so parity holds by construction. It shares one internal resolver (catalog to
bindings) and one evaluator factory with `buildAuthorizationSnapshot` /
`createAuthorizationSnapshotEvaluator` (#3817), but never goes through a snapshot: its
evaluators get the validator output once, unconverted.

- **The snapshot** is `{ definitions, grants }` as plain, JSON-safe bindings: a top-level
  `Date` stored as epoch ms, a `$regex` `RegExp` as its slash literal; any other value JSON
  cannot carry makes the tree unstorable (definition left out, grant keeps the withheld
  node), never a throw. Stored, it is untrusted: the evaluator re-projects every tree (a
  grant tree partially, #3823), re-binds each grant to the
  first definition of its namespace (dropping one naming none) and refuses `realmScope` on
  a definition (the definition layer applies no reach, so honouring it would fail open). `{ definitions }` alone is the flat list of
  self-contained bindings, ORed across same-named bindings. Rejected: a flat list with
  reach baked in for one realm (lossy: it drops every grant it cannot express).

- A grant naming a definition or policy the catalog lacks throws
  `AuthorizationCatalogStaleError`: refetch and rebuild. Never read an absence as a deny. A
  reference the refetched read still lacks is remembered absent for that read
  (`catalogAbsent`, kept by `AuthorizationCatalogCache`): its grant is dropped, a missing policy
  withheld, so a token naming a removed definition costs one refetch per read, not per request
  (#4062). Never mark the whole read authoritative: a definition created after it would deny.
- `policies: null` is NOT stale: deny the permission, drop its grants.
- A tree the consumer cannot project (unknown type, refused config) leaves only the
  definitions referencing it unresolved (`definitionsUnresolved`); a grant naming it keeps the tree's partial projection, only
  the subtree that cannot be projected withheld (#3823). Exact because the engine answers a
  node without an evaluator, or whose validator refuses it, as not evaluable; a composite
  whose own validator refuses its children is withheld whole, as it fails whole on the
  server; a tree hiding a binding node inside a withheld part projects as a bare
  `permissionBinding` node, since the binding evaluator answers the whole term not
  evaluable whatever its siblings settle. A malformed catalog (duplicate namespace) still throws. `buildPermissionKey`
  URI-encodes its segments, so a realm or client named `*` or holding `/` cannot collide.
- A grant tree containing a `permissionBinding` node is kept and answered not evaluable
  (`INVALID`) by the binding evaluator, so it cannot re-enter the evaluator without bound
  (#3633). Kept, never dropped (#3817): an inverted binding check reads an absent grant as
  "holds none" and would pass where the server denies.
- **Policy types are open (#3635).** `PolicyDefaultValidators` sits next to
  `PolicyDefaultEvaluators`; `projectAuthorizationPolicy(input, validators?)` refuses what
  its registry lacks (and the withheld node always). Passed registries REPLACE the
  defaults; spread them. A validator without an evaluator projects and then denies.
- **server-core's type set is the `PolicyTypeRegistry`** (see *Policy evaluators are per
  decision point*): engines, the write path and the catalog read the one registry, so a custom or
  `remote` tree is projected into the catalog; a reader whose own registry lacks the type
  denies it. A stored policy of a type no module registers evaluates as
  `POLICY_EVALUATOR_NOT_FOUND` and accepts no options (400) (#3669, #3676).
- A `realmMatch` key is a realm key, `null`, or a list of either (#3636). Empty key and
  empty list deny; `undefined` is refused (the server would coerce it to `null` and reach
  global rows).
- Identity and grants are optional. Without an identity the consumer binds no grant and
  REMOVES any caller-supplied IDENTITY key (it can never inject an identity), so only
  identity-free definitions pass. Grants without an identity are refused.
- Why grants ride the introspection and not the catalog: introspection is the hottest read
  and per identity; the catalog is large, shared and on a slower clock.

### The batch check (`POST /authorization/check`)

Answers VERDICTS about the caller's own authorization for a public client that cannot
satisfy the catalog gate (#3600). Publishing every policy predicate instead was rejected.
It discloses no definition, no policy configuration, and no realm key the caller did not
supply. It sits on the `:id`-free authorization controller: `POST /permissions/check` would
be shadowed by `POST /permissions/:id`, and `check` is a legal permission name.

- **No permission gate and no login gate.** Anonymous is a caller class: identity-free
  definitions (`date`/`time`, or none) have an answer before sign-in. Identity-bound ones
  deny on their own because `PermissionBindingPolicyEvaluator` does not declare
  IDENTITY in `requires` (missing identity = not evaluable, not pending).
  `PermissionService.create` binds `system.default` unconditionally, so a default
  deployment answers anonymous callers an empty set. Cost is bounded by the body caps and
  the anonymous rate-limit bucket.
- **Body `{ names?, realms?, clients?, targetRealms? }`**, all optional; an empty body asks
  about every selected definition, so callers never keep a name list in step with their UI.
  - `realms` / `clients` select DEFINITIONS by owner; a definition is
    `(name, realmId, clientId)`, the unique key of `auth_permissions` (#3769).
    `targetRealms` is the resource realm each is checked against.
  - Owner selectors: `own` = caller's realm, or the request's TOKEN client (none for the
    console cookie or Basic); `ownOrNull` adds `null`; `granted`
    (`AUTHORIZATION_CHECK_GRANTED`) adds the owners the identity's grants name (none when
    scopes withhold the identity); an explicit list is verbatim. Rejected: a grant fallback
    inside `own` (it would mean two things).
  - `targetRealms` (`AuthorizationCheckTargetRealms`) takes `own`, `ownOrNull` or a list;
    no `granted` (a grant names an owner, not a resource location) and no `any`.
  - Defaults: `realms: [null]`, `clients: [null]`, `targetRealms: 'ownOrNull'`.
  - Explicit lists are never resolved, so nothing discloses a realm's or client's
    existence (unknown id = empty 200). Foreign ids are accepted: verdicts still run over
    the caller's own grants.
  - Each list is de-duplicated keeping first occurrence and order; callers must expect
    their own duplicates to be absent.
  - Rejected: answering a realm-owned definition only for its own realm (fuses the two
    realms, under-reports `any`, cannot tell same-named definitions apart).
  - Caps (`core/authorization/validator.ts`): 256 names
    (`AUTHORIZATION_CHECK_NAMES_MAX`), 4 entries per selector
    (`AUTHORIZATION_CHECK_SELECTOR_MAX`). Each (definition, target realm) pair is a
    synchronous tree walk on an ungated route.
- **Answer**: bare array `AuthorizationCheckPermissions`
  (`{ name, realmId?, clientId?, targetRealms }[]`, owners omitted when null), no envelope,
  no `version`. Unique by `(name, realmId, clientId)`. Only definitions reaching at least
  one requested target realm appear, so ABSENT = denied, and a `realmMatch` naming an
  unrequested realm fails closed for free. It is a pre-gate (upper bound): row-dependent
  junction policies are still decided per row.
- **`buildAuthorizationCheck` (`core/authorization/check.ts`)** reads definitions once
  through the catalog's `findDefinitions` into a `PermissionMemoryProvider`; grants are
  loaded once by the controller and ride on the identity. Per-name `findOne` would be
  hundreds of statements per login.
- **Everything downstream is keyed by the definition, never the name**: each `preEvaluate`
  passes the definition's `realmId` and `clientId`, and the expiry grant lookup matches the
  exact triple. Keyed by name, a realm-owned grant leaks onto a same-named global
  permission or the reverse.
- **A failed grant load fails the request, never answers as a denial.** Inside the engine
  a throw becomes issues and then a `PermissionError`, i.e. `200 []`, which the kit would
  memoize. The per-pair catch re-raises anything that is neither `PermissionError` nor
  `PolicyError`; a `PolicyError` denies only its pair, with a warning.
- **The bag carries `PERMISSION_BINDING`, `REALM_MATCH` and `IDENTITY`**, so identity and
  attribute-mode realm-match policies see what a request would give them. The evaluator is
  still wrapped in `RequestPermissionEvaluator`, which re-asserts IDENTITY from the request
  (or removes it), so placement cannot widen. `ATTRIBUTES` / `ATTRIBUTE_NAMES` are
  deliberately absent: a fabricated row could satisfy a policy the real row fails; absent,
  such a policy pends and permits (the documented upper bound).
- **Expiry (#3618).** `date`/`time` policies on the real clock report the next instant
  their verdict can change into `PolicyEvaluationContext.transitions`
  (`PolicyTransitionSink`), inherited by nested evaluations via context spread;
  `PermissionEvaluationOptions.transitions` passes it to `evaluate` / `preEvaluate` /
  `*OneOf` (not `compile`). Rules: report earlier, never later; nothing when the bag
  supplied `DATE`/`TIME` or the verdict cannot change; `invert` moves no instant; a time
  window end is reported as end + 60 s elapsed, never "local minute after" (DST fall-back
  would name the repeated hour).
  - Each pair gets its own `createPolicyTransitionCollector()`; an instant is kept only if
    the pair is held, or denied with the caller holding a grant for that exact definition,
    or denied while `deniesWithoutGrant` says the definition may pass without a grant.
    Otherwise the window would disclose boundaries of a permission the caller cannot
    hold, and the answer would depend on policy order.
  - Header: `Cache-Control: private, no-cache, max-age=N` (seconds to `expiresAt`, ceiled,
    clamped at 0), else `private, no-cache`. `max-age` over a custom header: relative
    (skew-immune) and CORS-safelisted.
- **Consumer: `createAuthorizationCheckEvaluator({ permissions, identity })`**
  (`@authup/access`). Looks entries up by context `realmId` + `clientId`, so a bare name is
  the global definition only. `data.realmMatch`: absent passes if any target realm did,
  `null` = global rows, the identity's realm id OR name = own realm (the server resolves to
  the id, its reach check accepts either), an array needs every member, anything else
  denies. `compile` answers `post`, or `deny` for an unheld definition.
- No counterpart on `POST /policies/:id/check`: policy names are unbounded, so a no-subset
  form has no defensible default.

**The kit store** reads this route only, with `realms: 'granted'`, `clients: 'granted'`,
`targetRealms: 'ownOrNull'`; a `realmMatch` naming another realm (`usePermissionCheck`'s
`realm`) asks `targetRealms: [realm]`, memoized per realm under the same key (#4161).
`realmId` / `clientId` name an owned definition by id. A bare name is the union of target
realms, so a `realmScope: none` grant does not enable a control.

- **Memo key = the introspection's authorization inputs** (subject, `scope`, grant list,
  by value), not the credential: keyed on credential, a role change mid-session would keep
  the first verdicts for the document's life. The comparison may over-refetch, never reuse.
- The memo also holds a local deadline (receipt + `max-age`, via
  `client.authorization.checkWithMaxAge`). One `setTimeout` per session commit refreshes
  it (never during SSR; delay capped at 2^31-1 ms and re-armed; cleared on re-arm and in
  `cleanup()`). The swap is dropped if the generation, the committed introspection, or the
  memo moved meanwhile. A failed timer refetch logs nobody out: retry after 30 s, doubling
  to 5 min (`CHECK_RETRY_DELAY` / `CHECK_RETRY_MAX_DELAY` in `core/store/create.ts`). A
  bearer session's `resolve()` refetches an expired memo explicitly, which catches timers
  held back by sleep or throttling.
- `permissionRevision` (watched by `usePermissionCheck` and the admin sidebar next to
  `status`) bumps only when installed verdicts DIFFER in canonical form; identical answers
  must not bump it (timer and cookie-mode navigations refetch constantly).
- `404` memoizes null and lands on the name-only view (the route has no gate, so 404 means
  an older server). Any other fetch failure rejects and clears the memo.
- **A failed BUILD commits a deny-all evaluator and never rejects** (a rejection reverts
  the staged session, revokes it and logs the console out). A failed FETCH rejects.
- Commits swap the delegate of ONE stable `StorePermissionEvaluator`; consumers hold
  `store.permissionEvaluator`. The server stays the enforcement point.

### The AuthZEN decision point (`POST /access/v1/evaluation`, `/evaluations`)

AuthZEN 1.0 over the permission checker (#4074; `core/authzen/`), so the subject gate
(#3604) stays in `buildPermissionCheckerData` alone; never re-check it in the service.

- The subject is evaluated AS STORED (`storedIdentity`): only `type` and `id` are read
  from the request, realm and client come from the stored subject, so a PEP cannot
  move a subject into another realm by `subject.properties`.
- An INACTIVE subject is denied whatever the permission asks for (#4100), on the
  permission check route too: without grants alone, a permission without a policy would
  pass. The policy check route evaluates it holding no grants.
- `action.properties.realmId` / `clientId` select the definition by its exact key
  (`safeCheckDefinition`, absent = `null`), never a same-named one.
- `resource.properties` becomes `attributes`, which switches the checker from pre-gate
  to full evaluation, as on the check route. A `context` naming `identity`,
  `attributes` or `permissionBinding` is refused (400): it would override the subject.
- A refusal of the request is an HTTP error (401, 400, gate 403, unknown subject 404);
  an unknown permission is `decision: false` with a 404 in `context`, the way the check
  route embeds it. A batch validates every entry before evaluating any.
- `max-age` follows the batch check's disclosure rule (`deniesWithoutGrant`).

**Decision points (#4075).** `PolicyEngine` asks its `IPolicyDecisionPoint`s in order:
`LocalPolicyDecisionPoint` (the evaluator map) first, the next only while the result names a
node without an evaluator (withheld or unregistered) and is unevaluable (for a compile: short
of a pass); a settled false never travels. Nested nodes never reach a decision point: the
composite and binding evaluators decide children on a `LocalPolicyDecisionPoint`, so a
remote one only sees whole permissions. `AuthorizationEvaluatorOptions.decisionPoints`
appends e.g. an `AuthZENPolicyDecisionPoint` per endpoint (`IAuthZENClient` port, no HTTP
stack), which abstains when it gets no answer. A full evaluation without `attributes` is
NOT forwarded: the server would pre-gate it, which widens. `compile` answers `post`
instead. Unresolved definitions stay as a withheld node only while a decision point is set.
The `remote` policy type shares `buildAuthZENEvaluationRequest` and `AuthZENHTTPClient`;
the credential client lives in core-http-kit (`createAuthZENCredentialsClient`).

### A user's client-owned grants apply through that client's tokens

A permission or role may be owned by a client. For a USER, such a grant applies only
through a token issued to that client (#3597); a role owned by X is withheld through a Y
token together with the global permissions it carries. Unowned grants always apply.
Deleting the client deletes what it owns (`ON DELETE CASCADE`): left unowned, it would
apply through every token.

- A request without a token client (clientless password grant, Basic, served console
  cookie) narrows nothing: it is first-party, and narrowing it would stop the consoles and
  Basic binding client-owned permissions. A bearer-mode admin console IS narrowed.
- System console clients are not exempted: public and auto-consenting, an exemption would
  hand any origin un-narrowed grants. Client subjects resolve their full grants.
- **`getForToken(token)` (`IdentityPermissionProvider`) is the one place narrowing
  happens**: a DISJUNCTION (unowned OR token client); an equality drops every global grant.
  `getFor(identity)` takes only `type` and `id` and returns full assignments, so identity
  metadata cannot narrow.
- Everything reads that one grant set:
  - **evaluation**: the authorization middleware installs `createGrantsResolver`: the
    request's own subject via `getForToken` with `useRequestTokenPayload`, any other
    subject or token-less request via `getFor`, memoized per request.
    `RequestPermissionEvaluator`, the batch check and `buildPermissionCheckerData` (which
    drops body-supplied grants) all use it.
  - **delegation**: `ActorContext.grants` via `buildActorContext`; `isSuperset` and
    `resolveJunctionGrant` take grant lists, never an identity; services read them through
    `getActorGrants` (none when the resolver is missing, so mistakes deny). Re-loading by
    identity at a call site compiles and silently widens.
  - **introspection**: `getForToken` of the INTROSPECTED token, never the caller's.
- `realm_access` / `global_access` claims apply the same rule to roles. A grant minting
  from an existing token must copy its `client_id` (refresh, MFA completion; the device
  grant binds the device's client).
- Open, by design:
  - `OAuth2AccessPolicyEvaluator` places IDENTITY only, so a binding node there denies.
  - Served consoles (cookie: identity, no token payload) fall through to `getFor`: grants
    owned by ANY client apply there.
  - An actor with an X token can assign itself an unowned role carrying grants it holds
    only through X: delegation checks what is held, not where it applies.
  - A user's owned roles/permissions sit in the tagged read cache. Removing a junction,
    deleting a role or deleting a permission invalidates at once.
- `isSuperset`'s role side includes every permission the role carries, regardless of
  client ownership (#3607).

### Policy evaluators are per decision point

`LocalPolicyDecisionPoint`'s constructor COPIES the evaluator map (`{ ...evaluators }`,
`packages/access/src/policy/evaluation/engine/local.ts`). Never hold the caller's object: every
one starts from the shared `PolicyDefaultEvaluators`, so `registerEvaluator` would leak
into every decision point in the process, and an evaluator with per-application state would
evaluate against another application's data. Only visible with two applications in one
process (the federation e2e spec, testing.md -> *A second application in one spec*). A
caller wanting a shared registry passes the same object to `registerEvaluators` on each.

In server-core every engine, the policy write path (`PolicyService`) and the catalog
projection take the process's `PolicyTypeRegistry` (DI `PolicyTypeRegistryInjectionKey`,
`PolicyModule`), never `PolicyDefaultEvaluators` / `PolicyDefaultValidators`: a reader on
the defaults would deny, refuse or withhold a registered custom type the others accept
(#3676). The registry refuses a type defined twice, a built-in included. The `remote`
(AuthZEN) type is registered only when `core.policyEndpoints` names a PDP, and its name
is reserved either way. A policy names an endpoint by key, never a url: a url in a row
would let any `PERMISSION_CREATE` holder make the server request an address (SSRF). It
never sends the identity's grants, and of the record only its `id` plus the fields a
policy lists, since the record can be a write payload carrying a secret. A credential or
`select: false` field is refused there, at write and at evaluation (#4101): `PolicyModule`
hands the names over, since `@authup/access` cannot read the entity metadata. An
unanswering PDP is suspended per SUBJECT, never as a whole: any identity can make authup
ask, so one slow request of its own must not deny everyone else.

### Grants are policy data

- `PermissionBindingPolicyEvaluator` loads nothing: it reads
  `IdentityPolicyData.grants` from the `IDENTITY` key. No identity or no `grants` member =
  not evaluable, `grants: []` = a plain false. The identity data validator must mount
  `grants`, or it strips them on the first read. Neither case is pending (the pre-gate
  permits pending).
- Grants ride ON the identity so no placer can pair one subject with another's grants.
  Rejected: a separate `grants` key with a subject tag.
- Whoever places an identity loads its grants: `RequestPermissionEvaluator`,
  `buildPermissionCheckerData`, `buildAuthorizationCheck`, and consumer-side
  `createAuthorizationEvaluator`.
- Reasons: a read inside the engine is flattened into a denial (403, or `200 []`), and a
  provider callback mid-evaluation blocks evaluating built-in policies outside the
  process.

### PermissionBinding & aggregated grants

Types in `packages/access/src/permission/grant/types.ts`:

- `Grant`: one raw grant: `permission` (`name`, `clientId`, `realmId`,
  `decisionStrategy`; identity = `name + clientId + realmId`), `policies` (Layer 1 from
  `auth_permission_policies` via `PermissionDatabaseProvider`, plus the Layer 2 junction
  policy via `getBoundPermissions()`), `realmScope` (`none | own | ownOrNull | any`,
  default `own`).
- `aggregateGrants` groups raw bindings into
  `GrantAggregate` = `{ permission, grants: { realmScope, policy }[] }`.
  No lossy collapse: every consumer (binding evaluator, `isSuperset`, junction propagation,
  memory provider) evaluates the disjunction.
- `realmScope` is a separate factor ANDed with the grant's policy, never folded into the
  policy expression (immune to the fail-open policy merge) and not part of the binding key.
  A specific realm set is expressed as a `policyId` `ATTRIBUTES` policy, not on the grant.
  See realms.md -> *Realm reach is a coarse `realmScope` enum on the grant*.

## Security: Permission Assignment

**`realm_admin` never holds `client_token_exchange_capability_*`** (`REALM_ADMIN_EXCLUDED_PERMISSIONS`), and those permissions are separate from `client_update`, which it does hold: a token exchange capability lets its client mint tokens resource servers trust for any opaque capability id, so writing one is a root of trust over every resource server, not a realm-local act. A grant writing one of `realmScope: any` must also reach every realm (`hasUnboundedReach`, so a policy-narrowed grant is refused), since that row acts on subjects outside its own realm. Withholding the row is not enough, since whoever can authenticate as the client holds what it delegates: `assertTokenExchangeAuthority` guards every route that decides that (`ClientService` secret rotation and the `TOKEN_EXCHANGE_AUTHENTICATION_KEYS`, a new or re-enabled trust anchor of its realm), and `secretReadGate` hides the stored secret of a client listing the grant from a realm-bound reader. A new client-authentication field or method belongs behind the same check.

### Superset Check

Role assignment (user-role, client-role, identity-provider-role-mapping) calls
`IdentityPermissionProvider.isSuperset(parent, child)` with the actor's grants
(`getActorGrants`, token-narrowed) as `parent` and the role's full grants
(`getFor({ type: 'role', id })`, unfiltered by client ownership, #3607) as `child`.
Disjunction- and policy-aware (#3158): every child grant must be dominated by some actor
grant. Exception (#3855): the grants on a realm- or client-owned permission are covered
when the actor passes the real `permission_update` gate on that permission row
(`reachesRecord` with the actor's evaluator, the third argument of `isSuperset`, so
realm reach and the permission's own policies decide) and holds `permission_update`
policy-free at least as wide as each of the role's grants of it (the gate checks the row,
not how far the role reaches). Holding it, the actor defines that permission (its policies,
so who passes it); without the exception a provisioned realm permission, which no admin role
holds, could not be delegated at all. Global permissions keep strict dominance. Binding a
permission directly (user, client or role permission) requires holding it
(`preEvaluate` plus `resolveJunctionGrant`), except through a manager grant (below).

**Manager grant (#3907).** `resolveManagerGrant` (`core/identity/permission/module.ts`) picks the
actor's grants of `permission_update` that are policy-free or carry exactly ONE non-inverted `clientMatch` policy;
any other policy-bound grant is excluded. Each candidate is gated alone through
the actor evaluator's `narrowGrants` (the evaluator over only that grant), and the reach is the widest
among those that pass. It applies to the superset check and to DIRECT binds (user-, client- and
role-permission), so a manager may bind a permission it manages without holding it,
through ANY client's token: #3597 narrows which HELD client-owned grants apply, not which
definitions an actor manages. Consequence: `realm_admin` (policy-free `permission_update` at
realm reach) can directly bind any permission of its realm without holding it.

`grantDominates(parent, child)` (`packages/access/src/permission/grant/dominance.ts`):

- **Reach:** `compareRealmScope(parent, child) >= 0` (`none < own < ownOrNull < any`).
- **Policy (`policyDominates`):** unrestricted parent covers anything; a restricted parent
  never covers an unrestricted child; two restricted grants cover each other only when
  provably the same (`isPolicyEquivalent`): equal `id`, or equal configuration after
  `normalizePolicyForEquality` strips the `id` and the caller's `ignore` keys recursively.
  server-core passes `POLICY_NON_SEMANTIC_FIELDS` (`core/entities/policy/constants.ts`). Same `type`
  is not equivalence (#3159: `department=X` must not confer `department=Y`). Containment of
  different trees is undecidable, so anything else is distinct (fail-closed).
- **Invariant:** every key in `POLICY_NON_SEMANTIC_FIELDS` must stay non-evaluation-affecting;
  adding an evaluation-relevant key widens equivalence into an over-permit.

### Junction Policy Propagation

Creating or updating a role/user/client permission junction:

- The service calls `resolveJunctionGrant(await this.getActorGrants(actor), { name,
  realmId, clientId, realmScope })` with the REQUESTED reach (`validated.realmScope ?? own`
  on create; `data.realmScope ?? entity.realmScope` on update, so a policy-only update
  cannot widen).
- `selectGrantForRequest` (#3160) ranks grants by reach capped to the request,
  policy-free preferred on a tie. Not a global ceiling: a mixed-grant actor propagates its
  policy-free `own` grant for an `own` request rather than the wider grant's policy.
- The selected grant returns UNCAPPED; the consumer stores `realmScope = min(requested,
  selected)` and the selected grant's OWN policy id, never the target's. A restricted grant
  whose policy is not propagatable (id-less composite) fails closed to `none`.
- Uncapped return keeps the rule "only an `any` policy-free actor may set an explicit
  `policyId`" exact.
- No policy-content comparison is needed here (the actor only propagates its own policy),
  unlike the superset check.

**API tokens of `@authup/api-token` delegate by their own rule** (stated in `packages/access/src/authorization/delegation.ts`), not by `isSuperset`: their evaluator has no catalog, so a grant must carry the restrictions of the definition layer too, and policies are compared only after `buildAuthorizationSnapshotGrant` dropped their ids, which the caller claims. A new built-in policy type is refused there until `isTransferable` names it. The identity evaluator ignoring `invert` without `types`, and an undefined permission counting against a consensus, are part of the proof. A token with an owner always acts as them, so a policy that reads who asks decides the same for both. The definitions come from the service, never from the caller of `create`, and a token without an owner is limited by nothing. A token with an owner is held to the same rule on every verification, against the grants `resolveOwnerGrants` answers. Who may create a token, and that no API token does, is the app's check.

## Self-Edit Pattern (declarative field denylists)

Identities edit their own rows via `*_SELF_MANAGE` permissions; admin-only fields are
blocked by an inverted ATTRIBUTE_NAMES policy bound to the permission. No hardcoded field
stripping in services.

### Permissions

| Permission | Identity type | Denylist policy |
|---|---|---|
| `client_self_manage` | client | `system.client_names_self_manage` (`invert: true`) |
| `user_self_manage` | user (own User columns and own UserAttribute rows) | `system.user_names_self_manage` (`invert: true`) |

Defaults (declared in `app/modules/provisioning/sources/default/module.ts`):

| Policy | Denylist `names` |
|---|---|
| `system.client_names_self_manage` | `active, realmId, pathId, authMethod, tokenBindingMethod, secretHashed, secretEncrypted, grantTypes, accessPolicyId` |
| `system.user_names_self_manage` | `active, nameLocked, status, statusMessage, realmId, pathId, emailVerified` |

- Client: `authMethod` (switching away from `secret` clears it), `tokenBindingMethod`, the
  storage flags (downgrade persists plaintext), and the admission controls `grantTypes` /
  `accessPolicyId`. `realmId` is validator-stripped on update already; kept as defense in
  depth.
- A self-managing client rotates via `POST /clients/@me/secret`; the service hands the
  policy the storage flags only when the mode changes, so this denylist refuses a mode
  change (clients.md -> *Client secret storage and rotation*).
- **Denylists fail open**: a new column mounted in the validator is self-editable until
  added. Extend the denylist with any admin-only column you add.

### Unified user-namespace policy

- `USER_SELF_MANAGE` governs User column edits AND UserAttribute writes:
  `UserAttributeService` evaluates `{ attributes: { [name]: value } }`, so a custom key
  never meets the column denylist and never shadows a column. An actor with
  `USER_UPDATE` takes that path instead and is not subject to the denylist.

### Service flow

- `{Client,User}Service.save()`: on update, `preEvaluate(<E>_UPDATE)`; on denial, fall
  back to `<E>_SELF_MANAGE` only when the actor IS the row, then after validation
  `evaluateRecord(<E>_SELF_MANAGE, { realm: entity.realmId, data: { attributes:
  validated } })`. Unmounted fields are stripped by the validator before the policy sees
  them.
- Self-manage reach is matched against the STORED row's realm (also for the secret
  rotation and the user-attribute self path), so a grant at `realmScope: none` permits no
  self-edit.
- **The update WRITE (only) runs in a row-locking transaction (#3526)** via
  `transaction<R>(fn)` on `IUserRepository` / `IClientRepository`:
  - Pre-work (lookup, gates, validation, `validateRelations`, `checkUniqueness`,
    derivations) stays outside. It acquires second pooled connections; inside a
    transaction ten concurrent saves deadlock the pool.
  - The request produces a PATCH (validated + derived fields, minus fields echoed back
    unchanged, minus `name` when the name lock reverted it). Inside the callback: lock-read
    the fresh row (`FOR UPDATE`), merge the patch, re-check rules depending on current
    state (`nameLocked`; the client secret follows the fresh `authMethod`), save. TypeORM
    then writes only changed columns, so concurrent writers' columns survive.
  - The gates judged the pre-read row, so a fresh row differing from it (`updatedAt`
    aside; a path also when its recomputed `path` differs) aborts the transaction
    (`StaleRowSignal`); `retryOnStaleRow` (`@authup/server-kit/core`) re-reads,
    re-authorizes and retries, then 409.
    Without it a concurrent commit lands a pair no gate saw. `PathService.update` too.
  - Nothing inside the callback may use a pool-bound repository (same rule for the entity
    audit row, which rides `event.manager`, #3539).
  - On sqlite the seam is an unlocked passthrough (no `FOR UPDATE`, one shared query
    runner). The caller names the lock (`{ lock: 'write-non-key' }`): repoly's
    `transaction` takes none by default. Deliberately unlocked: registration, password recovery, the federated account manager's user writes.
  - The lost-update regression only reproduces on mysql/postgres (testing.md).

### preEvaluate is derived from data availability (tri-state, issue #3286)

- A policy whose `requires?(value)` keys are absent from the bag returns
  `{ success: false, pending: true }` instead of evaluating missing data. Built-ins:
  - identity -> `[IDENTITY]`; attributes -> `[ATTRIBUTES]`; date/time/composite -> none.
  - attributeNames -> none, reports pending itself (#3321): it settles against EITHER its
    own `ATTRIBUTE_NAMES` key (a names list) or the `ATTRIBUTES` record's keys. The list
    decides alone when given; the record's keys are read only without one. The engine
    gate is AND-only.
  - A per-row read check (a list's `post` loop, the user and client record reads) hands
    `ATTRIBUTES` the row's whole default columns plus the columns its schema declares for
    the check (`RECORD_CHECK_FIELDS`, the user's `email`), whatever `fields=` asked for, and
    `ATTRIBUTE_NAMES` the keys the response carries (topics/query.md). Judging the
    loaded columns instead would turn a field-level read gate into all-or-nothing.
  - permissionBinding -> `[PERMISSION_BINDING]`; IDENTITY deliberately NOT declared, so a
    missing identity is not evaluable and a scope-restricted bearer (`grants: []`) settles
    false; both fail the pre-gate.
  - realmMatch -> `[IDENTITY]` in scope mode, `[IDENTITY, ATTRIBUTES]` in attribute mode.
    Scope mode without a `realmMatch` key neutral-passes in a full evaluation (the
    resource has no realm) and PENDS at the pre-gate (`ctx.preliminary`, set by
    `preEvaluate`; an uninverted `any` still passes): passed there, an inverted ancestor settles a deny
    the row's realm overturns. A binding node keeps such a reach unknown on both sides.
  - clientMatch (#3907) -> `[IDENTITY]`: passes when the record owner's
    `clientId`, under the `clientMatch` data key, is non-null and equals the acting client's id
    (a global row never matches).
    Every gated site supplies the key (`RecordTarget.client`, `EntityUpdateEvaluationResolvers.client`:
    a permission, role or policy row's own `clientId`, a junction's definition owner, for role-permission
    the ROLE). Absent in a settled evaluation it is unevaluable and fails, never inverted;
    in a preliminary one it pends. Never matches a user. Backs the built-in `system.client_owned`
    policy. A grant carrying it is delegable like any held grant and keeps the policy, which
    then reads the new holder's definitions: a `client_admin` client can make another client
    admin of its own definitions, and revoking the first does not revoke the copy.
- Composites treat pending children as unknown and settle only when no resolution could
  change the outcome. **`invert` is never applied to a pending result.**
- **The third outcome is `unevaluable` (#3817)**, on `success: false`, never with `pending`
  or a condition: no type, no evaluator, a throwing evaluator or validator, an empty
  composite, an unparsable attributes query, a settled missing-data path (a binding check
  without an identity or without a grant list). `invert` is never applied to it; the
  pre-gate never permits it; `compile` drops it. `grants: []` is a known fact, a plain
  false. Rejected: an opt-in fail-closed mode (the engine already claimed the behaviour).
- A composite or binding node with a pending term next to an unevaluable one stays pending
  and reports `reachable: 'pass' | 'fail'`, the one settled outcome still open (absent:
  both); it is unevaluable only when nothing pends or no outcome is left. An unevaluable
  grant term with a pending reach (a query build) still fails out of reach, so it pends
  as able to fail and never settles the node to `deny`. `invert` swaps `reachable`.
  CONSENSUS never narrows. Under `withConditions` a pending result states two exact
  conditions (#3825): `condition` (rows it passes for) and `failCondition` (rows it fails
  for); a row in neither could not be evaluated. `invert` swaps them, so negation never
  reads such a row as a failure. An absent side is UNKNOWN: the engine derives
  `failCondition = not(condition)` only for a leaf it lowers itself via `toCondition`,
  never from a result an evaluator returned.
- A pending junction policy is a pending grant term; the disjunction settles false only
  when every term settled.
- A childless composite fails closed with `PolicyIssueCode.INVALID` (#3304);
  `PolicyProvisioningValidator` rejects it at config load. The entity API create path is
  NOT gated (the admin UI creates the composite before attaching children).
- `preEvaluate` passes `pendingPolicies: 'permit'` (default `'deny'`): it permits a pending
  tree unless `reachable` is `'fail'`; `compile` drops a pending `'fail'` like a false and
  answers `post` for any other pending tree without a condition. New policy types place
  themselves via `requires`; there is no exclusion list. The full `evaluate()` with data
  denies on pending.

**Condition lowering (#3286):** optional `IPolicyEvaluator.toCondition?(value, ctx)`
expresses a pending policy as a rapiq `ICondition` over row attributes, opt-in via
`PolicyEvaluationContext.withConditions`.

- Composite: settled children drop out; each side composes ALL-OR-NOTHING per node
  (pushing one OR disjunct wrongly excludes rows) unless a sibling already decides it;
  CONSENSUS never lowers; `invert` swaps the two sides. rapiq `not()` (null-inclusive)
  only derives a leaf's fail side.
- The condition is exact: row matches iff the pending subtree settles true on it.
- Lowerable: `clientMatch` only when the caller passes `clientAttributeName` (the
  permission and role list reads pass `'clientId'`), `attributes`, `realmMatch` scope mode (field `attributeName`, default
  `realmId`; under `withConditions` an absent `realmMatch` key PENDS instead of
  neutral-passing), strict single-key attribute mode. Anything else is a per-row
  post-check.

**Permission compile:** `IPermissionEvaluator.compile(ctx)` ->
`allow | deny | { verdict: 'conditional', condition } | post`.

- Multiple names compile as a disjunction; any `allow` short-circuits, any non-expressible
  name degrades the whole result to `post`.
- The binding evaluator composes `and(reach, junctionPolicy)` per grant; a policy-free
  `any` grant settles true (admin fast path, `allow`); `none` reaches nothing.
- `getMany` consumers: `deny` -> append `inArray('id', [])`; `conditional` ->
  `appendQueryConditions` (exact pagination and totals); `post` -> per-row `evaluate`,
  `meta.total` left as the repository's candidate count.
- Ownership alternatives compose service-side as `or(<ownership>, compiled.condition)`
  (ownership alone on `deny`): Session/Consent (`sub`+`subKind`), Event
  (`actorId`/`actorType`), User (`id`, user identity only), UserAttribute (`userId`,
  compiling `USER_UPDATE` only), UserAuthenticator (`userId`), IdentityProviderAccount
  (`userId`, reach on `userRealmId`, #3601). Pure gates: Key, TrustAnchor, RoleAttribute,
  the four global-capable entities (#3574) and the eight junction services, which pass
  `realmAttributeName: this.ownerRealm.key` (#3594).
- `EventService.resolveReadVisibility` (foreign-realm probing) survives only as the `post`
  fallback.
- The client secret gate is on the client SCHEMA (`secretReadGate`, `fields.validateMany`,
  #3322), not the service; it fails CLOSED on `post`.
- `FakePermissionEvaluator.compile` defaults to `post`; override via `setCompileResult`.

**The `post` verdict is approximate (#3595).** It fetches one page through the un-gated
query and drops rows. `meta.total` stays the candidate count: an upper bound on the
accessible rows, on the same scale as `offset` and `limit`, so paging by it reaches every
page; subtracting dropped rows would stop a client before pages that still hold rows. A
page may be shorter than `limit` (even empty) while later pages hold rows. Consumers must
page to the end and not show `meta.total` as an accessible count. The total and the page
shape also tell a caller that candidate rows it cannot read match its filter, so `post` is
a fallback, not a boundary: only a gate that runs as a condition hides them. Ownership-alternative
services skip the `or(...)` on `post`, widening the fetch further. `SessionTokenService.getMany`
lowers its reach onto the joined session (`realmAttributeName: 'session.realmId'`), since a
token row has no realm column. Rejected:

- Fetching the whole collection before paginating: schemas cap `maxLimit: 50` to bound
  reads; this would make list requests unbounded.

An `attributeNames` policy is a predicate over names, not row values, so it has no row
condition: a list settles it field by field instead and it decides what a row shows
(topics/query.md). `post` is only reached when a grant carries a policy that does not
lower (a consensus, a custom type), or an `attributeNames` policy on a read whose fields
do not name its keys; an inverted composite over one hands `invert` to its children, since
inverting its result would let more names widen the reach (#4217); default `admin` / `realm_admin` grants are policy-free and compile
`conditional`.

### Options on tree roots

`AttributeNamesPolicyValidator` reads `names` from the policy's options. A policy bound to a
permission is loaded as the root of a closure-table tree, and
`PolicyRepository.findDescendantsTree()` (`app/modules/database/repositories/policy/tree.ts`)
must hydrate the root object it was handed, which is another reference than the closure's own
copy; without it the root's options stay unloaded and validation fails `value_invalid`. Both
Layer 1 (`PermissionDatabaseProvider`) and Layer 2 (`bindings.ts`) depend on it.
