# Paths (folders)

Loaded on demand, not imported by CLAUDE.md. Read it before changing this area.

### Paths (folders)

`auth_paths` holds the folder trees users, clients, roles, permissions and
policies are filed under (Keycloak groups without role mappings): one tree per
realm plus a global one.

**Shape.**

- `parentId`: nullable self-FK, `ON DELETE CASCADE`, null = root. `name`: one
  segment, canonicalized like every identifier. `path`: the SERVER-MANAGED
  full slash path (`sales/berlin`, `varchar(255)`, unique per
  `(realmId, path)`), derived from the parent chain and never accepted from a
  caller. `realmId` null = a global folder, immutable like every realm. A
  parent has the same realm value, so the trees never nest into each other,
  and one path may exist in all of them.
- **Only an explicit `null` selects the global folders** in the repository and
  `unwindPaths` (`buildPathRealmCondition`); an unset realm matches nothing. A
  `findOneBy` drops an undefined key and then matches any realm, so callers
  pass `realmId ?? null`.
- A full path as key addresses the global folder unless a realm key comes with
  it (`PathService.findOneByKeyOrFail`), for read, update and delete alike: searching
  every realm would let `DELETE /paths/forum` hit an arbitrary one.
- No `@Tree`, no closure table: descendants are a prefix on `path`, ancestors
  its prefixes, children `eq('parentId', x)`. A duplicate segment collides on
  the derived path; for global folders that needs the #3559 coalesce index
  (topics/realms.md -> *Entity Categories*).
- Depth is capped at `PATH_MAX_DEPTH` (15, `@authup/core-kit`).

**No authorization semantics.** A folder grants and withholds nothing and is
not a reach axis; `@authup/access` knows nothing of it. Do not add a
`pathScope` next to `realmScope`.

- Folder-scoped delegation is an ordinary `ATTRIBUTES` junction policy:
  `{ pathId: { $in: [...] } }` on a `USER_*` / `CLIENT_*` grant, or a
  `$startsWith` over `path` on a `PATH_*` grant. Updates under such a grant are
  checked against the stored AND the updated row (`evaluateUpdate`, #3654), so
  a delegate can neither refile a row into its folder nor out of it.
- `PolicyAttributesValidator` refuses `$regex` at any depth on every
  `/policies` write (synchronous regex on the shared event loop; sqlite has no
  `regexp`). Provisioning files are not checked, and stored rows keep
  evaluating.
- Only a global admin can author such a policy: `applyJunctionCreateGrant`
  nulls a requested `policyId` unless the actor holds an uncapped, policy-free
  grant (#3158 / #3159 / #3160). A `sales` admin cannot mint a `sales/emea`
  one.

**`pathId` on user, client, role, permission and policy.** Nullable,
`ON DELETE SET NULL`, null = unfiled. Mounted for CREATE, UPDATE and
PROVISIONING (unlike `realmId`, a row is movable). It is in both
`*-names-self-manage` denylists, so nobody refiles themselves. It is filterable
and index-leading but deliberately NOT sortable.

- **Filing rule:** a folder of the row's own realm or a global one, so a global
  row takes global folders only. `assertPathAssignable`
  (`core/entities/path/helpers.ts`) is its one assertion: every service write
  taking a `pathId` and `saveUser` below call it, since `validateRelations`
  checks existence only. It runs after the permission gate, per node of a
  policy tree (a child inherits no folder).
- On a policy `pathId` is a COLUMN: it stays in `POLICY_KEYS`, else it lands in
  the option store.
- `POLICY_NON_SEMANTIC_FIELDS` (`core/entities/policy/constants.ts`) must keep `pathId` and `path`:
  `grantDominates` and `isSameGrant` compare every other field, so identical policies in different
  folders would stop matching in the superset check and refuse role
  assignments.

**The `path` relation is ungated, the collection is not.** `path` is ungated in
`RELATION_TARGET_READ_GATES` like `realm`: a reader of a row may see where it
is filed (the account console's `GET /users/@me?include=path`, the admin list's
folder column). `GET /paths` stays gated on the `PATH_*` read triple, so the
folder tree and subtree lookups need `PATH_READ`.

**Lifecycle.**

- Rename (`{ name }`) and move (`{ parentId }`) recompute the folder's `path`
  and rewrite every descendant's by prefix in ONE transaction with row locks
  (`lock: 'write-non-key'`). A new parent must share the realm value and not the folder or a
  descendant.
- Two renames at different depths of one chain take locks in opposite orders
  and the database aborts one side. The adapter retries on
  `isDatabaseLockConflictError` (typeorm-extension): the aborted transaction
  wrote nothing and the callback derives every write from its own locked reads.
  Unretried, that race answers 500.
- A create locks its resolved parent and writes only when THAT read yields the
  path the gates ran on; a different path aborts and the create is authorized
  again (`retryOnStaleRow`, a conflict after three attempts). Otherwise an
  ancestor rename in between stores a path its own parent chain contradicts,
  or one no policy saw, and nothing recomputes it later.
- Delete is never refused on occupancy and never relies on the DB cascades:
  `unwindPaths` (`app/modules/database/repositories/path/unwind.ts`) unfiles
  the subtree's rows of all five types (for a global folder in every realm),
  then deletes folders deepest first, in one transaction. A new type carrying
  `pathId` must be added there. The realm delete runs the same unwind. Left to
  the cascades, InnoDB's limits (15 cascade levels, 30 tables per statement
  from MySQL 9) make a deep delete a 500. The cascades stay as a backstop.

**`ensurePath(repository, realmId, 'a/b/c')`** ("mkdir -p") is the one
primitive for any caller holding a path STRING (`null` = the global tree): the
provisioning synchronizers (`paths`, `relations.path` / `globalPath`) and
`IdentityProviderAccountManager.saveUser`.

- Federated users are filed under `sources/<provider name>` at CREATE when no
  attribute mapping targets the folder. Forward-only (never refiles) and
  never-fail (a folder must not fail a login).
- A MAPPING re-applies on every login (overwrites a manual refile), supplies a
  folder UUID, and runs `assertPathAssignable` in `saveUser`, because that write
  bypasses `UserService.save` and a foreign folder would leak through
  `include=path`.
- The walk runs inside the repository transaction so no ancestor is renamed
  under it. A unique-index race on a not-yet-created segment is recovered
  OUTSIDE the transaction by re-running the walk: postgres aborts the whole
  transaction on a failed statement, so an in-transaction re-read fails too.

**Provisioning.** `paths` of a realm entry or of the root (global folders)
declares folders by full `path` plus `displayName` / `description` and
`strategy`, synchronized before everything that can be filed. An entry is filed
through `relations.path` (the row's own realm) or `relations.globalPath`, one of
the two (`resolveRelationPath`), over `ensurePath`, so it needs no `paths`
declaration. The folder is resolved only on the branch that writes the row
(`createOnly` over an existing row creates no chain), and under `merge` a
declared folder applies even when the strategy's `attributes` list omits
`pathId` (#3632). The policy synchronizer knows no strategy: it applies a
declared folder on every boot and leaves `pathId` out of the write otherwise, so
a manual filing stays.

**Listing rows by folder.**

- Always `inArray('pathId', ids)`, never `filter[path.path]` (a join per read).
  The console resolves the subtree on `GET /paths` (sibling-safe prefix plus
  the folder itself, over the realm's AND the global tree), paged to
  `meta.total`. Sort the walk by `path,id`: the same path in both trees ties.
- Two ceilings in `packages/client-web-components/src/composables/path-scope/module.ts`:
  `PATH_SCOPE_PAGE_LIMIT` (10 pages) and `PATH_SCOPE_ID_LIMIT` (300 ids; more
  outgrows node's 16 KB header budget). Past either, the console scopes NOTHING
  and says so: a silently short folder list is a wrong answer, not a narrower
  one.
- The `path` prefix filter is a scan on postgres/mysql (`@rapiq/adapter-sql`
  lowers `startsWith` over `lower(column)`, no matching index). Accepted: the
  table is small.

**Reloading a collection whose base query a page narrows.** All four rules are
needed for `?path=` to reach the server:

- Reload post flush: the manager reads its base query off its `query` PROP,
  which updates only on parent re-render.
- A load issued while another runs supersedes it (latest wins). The page
  still waits for `busy` to clear and asks once, so it sends one request per
  scope instead of cancelling the mount load on every settle, and it never
  compares `data` afterwards (that cannot tell its own load from the running
  one). The wait has no deadline (any ceiling
  answers a folder with the whole realm); it ends on `busy` clearing or the
  page unmounting, and a newer scope supersedes an older wait.
- A scope still RESOLVING contributes no filter; one resolved to nothing
  contributes the empty id list (rapiq encodes an empty `in` as constant
  false, which would list nothing while the lookup is out).
- A folder in the route stays pending until the `PATH_READ` check SETTLES
  (`usePermissionCheckState().settled`), else the first load lists the whole
  realm (#3632).

A failed lookup, and one missing the named folder, stay fail-closed (list
nothing) but report `failed` (with `retry`) / `missing` so the page shows a
notice. The parent picker offers folders of the folder's own realm value only,
an existing folder and its subtree excluded.

The delete confirmation reads the subtree by the ROW's realm value (`null` =
the global tree), never by the managed realm, or a global `forum` would count
the realm's.

**The tree pane (`APathTree`, kit).** Renders `<VCTree>` over
`parseTreePaths`, whose node `id` is the full path, so a selection travels into
`?path=` unchanged. A path present in the realm and globally is one node and
scopes to both subtrees.

- It walks the realm's and the global folders to exhaustion, bounded by pages only
  (`PATH_TREE_LIMIT`), never by the 300-id budget: a folder missing from a tree
  is unreachable.
- It expands the selected folder's ancestors itself (`buildPathTreeExpansion`),
  else a deep `?path=` link selects something invisible.
- `VCTree` is generic, so it is registered globally (like `VCTable`), and the
  kit theme imports `@vuecs/tree/style.css`; without it every level renders at
  the margin.
