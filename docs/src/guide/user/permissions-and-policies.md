# Permissions & Policies

In Authup, permissions and policies are two central concepts for controlling access within the system.
While permissions represent the basic ability to perform an action, policies enable detailed control over the conditions under which a permission is actually granted.

## Security Model

Authup implements an **allow-by-default** authorization model:

- A **permission** represents the ability to perform an action.
- Permissions are **not restricted by default**.
- **Policies** restrict permissions. Permissions can have **multiple policies** attached (n:m), combined using a `decisionStrategy`.
- If no policies are attached to a permission, the permission is **publicly executable**.

This applies to authenticated users, anonymous users, and machine clients alike.
Access restrictions must always be expressed through explicit policies.

## Permissions

A permission fundamentally describes an action on a subject/object.
It exists independently of roles and users.

Examples:
- `user_read`
- `user_update`

A permission may be:
- **unrestricted** (no policies attached): globally executable by anyone
- **restricted** (one or more policies attached via the `auth_permission_policies` junction table): only executable when the policy conditions are satisfied

However, these permissions alone are not sufficient to enable context-dependent access controls.
This is where policies come into play.

### Naming for applications with several modules

The name of a permission, a role or a policy is unique per owning client and realm: one client
cannot own two roles named `admin` in one realm. When an application has several modules, name its
definitions `<module>.<name>`, for example:

- `forum.admin` and `billing.admin` as roles
- `forum.post_delete` and `billing.invoice_read` as permissions

[Folders](./paths.md) can group the definitions of a module, for example `forum` and `billing`. They
do not separate names: two roles named `admin` of one client still collide when they are filed in
different folders. A folder also has no effect on access.

## Policies

A Policy defines a set of rules and conditions that determine whether a permission is granted in a specific context.
Each policy is configured with a set of parameters (config) and is evaluated against input data (input) provided at runtime.

A policy does not directly grant or deny access.
Instead, it evaluates whether its conditions are satisfied based on the input.
Policies are evaluated by policy evaluators, which implement the specific logic for each policy type.

The system provides several [built-in](../../sdks/javascript/access/policies.md) policies out of the box, covering common use cases such as time-based, identity-based, and attribute-based access control.

### Composite Policies

Policies can be combined using **composite policies** with a decision strategy:

- **UNANIMOUS**: all child policies must pass
- **AFFIRMATIVE**: at least one child policy must pass

This allows building policy trees that express complex access rules from simple building blocks.

## System Policies

Authup ships with built-in **system policies** that define default security restrictions.
These are created and maintained automatically on startup:

- `system.default`: a composite policy (UNANIMOUS) that bundles the standard restrictions
- `system.identity`: requires a valid identity (user or client)
- `system.client_owned`: a `clientMatch` policy that passes when the actor is a client and owns the record (a permission, a role, a policy, or the definition a junction row binds). It never matches a user or a global record. It is bound to every permission of the built-in `client_admin` role
- `system.permission_binding`: checks that the identity has the permission assigned, and enforces the grant's **realm reach** (see [Realm Scoping](#realm-scoping))

> Realm isolation is **no longer a policy**. It lives on each permission grant as the
> coarse, fail-closed `realmScope` column and is enforced as a separate factor inside
> `system.permission_binding`. The former `system.realm-match` / `system.realm-bound` /
> `system.realm-or-global` policies have been removed. The `realmMatch` policy *type*
> remains available for user-defined policies, as does `clientMatch`.

System policies:
- Are marked as `builtIn` and cannot be modified or deleted via the API
- Are synchronized to the database on every startup

### Policy Assignment

Permissions reference policies through the `auth_permission_policies` junction table.
Multiple policies can be attached to a single permission, and the `decisionStrategy` on the permission controls how they are combined:

- **UNANIMOUS** (default): all attached policies must pass
- **AFFIRMATIVE**: at least one attached policy must pass

Typical configurations:
- **Most built-in permissions** have `system.default` attached: the standard restriction
- **Custom permissions** can have any combination of built-in and custom policies
- **No policies attached**: unrestricted (publicly executable)

The system only manages built-in policies. Users can create and assign custom policies via the API.

## Realm Scoping

Authup distinguishes between **global** and **realm-scoped** entities:

- **Global entities** (permissions, roles, scopes, policies, [paths](./paths.md)) can have `realmId = null`: they exist outside any realm and are reusable across all realms.
- **Realm-scoped entities** (users, clients) always belong to a specific realm.

On create, a missing `realmId` and `realmId: null` mean the same thing, and the entity type decides what:

- a permission, role, scope, policy or path created without a realm is **global**. To create one inside a realm, pass that realm's id as `realmId`. Creating a global entity needs a create grant that reaches global rows (`realmScope: ownOrNull` or `any`), so a realm admin, whose create grants sit at `own`, is refused with `403` when it omits `realmId`.
- a user or client created without a realm lands in the **realm of the caller**.
- a permission or role owned by a client (`clientId`) and created without a realm lands in the **realm of that client**. A `realmId` other than the client's realm is refused with `400`.

`realmId` is set once, on create: an update never moves an entity to another realm. The owning `clientId` of a permission or role is set once as well: an update cannot change it (to change it, create the entity again), but a name-keyed update still uses it, together with `realmId`, to pick the row. The no-realm rule also decides which row a name addresses: `PUT` or `POST /roles/<name>` (and the same for permissions, scopes and policies) without a `realmId` addresses the **global** row of that name owned by no client, or, for a permission or role whose body names a `clientId`, the row of that name owned by that client in its realm. To address a realm's row by name, send its id as `realmId`, or use the nested route `/realms/:realmId/permissions` or `/realms/:realmId/policies` where one exists. A uuid key without `realmId` addresses its row in whichever realm it lives. A name key with a `realmId` addresses that realm's row owned by the `clientId` the body names, or by no client when it names none. A `realmId` that names no realm is refused with `400`.

A policy created with a `parentId` and no `realmId` is global, like any other policy created without a realm. Its realm is not checked against the parent's: a global policy may serve as a building block under a realm's composite policy.

A child changes what its parent decides, so attaching a policy to a parent, moving it to another one, detaching it and deleting it each need the update permission on the parent, in the parent's realm. Through the API, a child can never be attached to a built-in policy; provisioning maintains the children a built-in policy declares. Detaching or deleting a child found under one needs the update permission in the built-in policy's realm.

A custom permission created without a realm and without a `clientId` is global. What the built-in `realm_admin` role receives depends on where the permission comes from:

- **Declared in provisioning** (the built-in ones and every global permission a provisioning file declares): a start binds it at `ownOrNull` reach, unless the file excludes it or names another reach for it. A binding that exists keeps its reach unless the file names one for that permission. See [Provisioning](../deployment/provisioning.md#limiting-what-realm_admin-receives).
- **Created through the API**: not bound, on create or on a later start, as long as no provisioning file declares a permission of that name. Whoever creates it binds it to `realm_admin` with a role-permission and chooses the reach there. A binding an earlier release wrote on start is kept.

A permission with a realm, which includes every client-owned one, is not granted to the built-in `realm_admin`.

A resource server should not treat holding a permission as reach over a resource without a realm. A check without a record realm (`preEvaluate`) only says the permission is held, and a record realm of `null` admits `ownOrNull`. Managing a deployment-wide resource needs `hasUnboundedReach` from `@authup/access`, which holds for a grant at `any` reach with no narrowing policy. The check relies on the `system.default` policy being bound to the permission, which Authup does by default: without it the reach of a grant is not evaluated, and a grant at `own` passes as well.

### Realm reach (`realmScope`)

Each permission **grant** (the row that assigns a permission to a role / user / client) carries a coarse, **actor-relative** realm reach in its `realmScope` column: which realms the holder may act on *when using that permission*:

| `realmScope` | the grant lets the holder act on… | typical use |
|---|---|---|
| **`own`** (default) | only the holder's own realm | the safe default; `realm_admin` writes |
| **`ownOrNull`** | the holder's own realm **and** global (`realmId = null`) resources | `realm_admin` reads: to use global building blocks |
| **`any`** | any realm, including global | `admin` |
| **`none`** | nothing (reserved) | - |

It is **fail-closed**: a grant with no explicit `realmScope` defaults to `own`. The reach is matched against the realm of the resource being acted on, **independently of and in addition to** any policy on the grant.

The two built-in admin roles are expressed purely through this reach:

- **`admin`**: every permission at `any`, so it acts on all realms (and global resources) **from an identity in any realm**.
- **`realm_admin`**: direct entity create/update/delete at `own`; reads and assignments at `ownOrNull`. It cannot touch another realm's resources, and cannot create or modify global entities. Permission bindings of a role are written at `own` as well, so it changes those of its own realm's roles only, never those of a global role such as `admin`. It does not hold the four `client_token_exchange_capability_*` permissions at all: see [Token Exchange](./token-exchange.md#permissions).

There is no special "master realm" privilege.

### Cross-realm protection for assignments

Realm reach also gates **assignments** (granting a role to a user, a permission to a role, a scope to a client, …): the write is gated by the realm of the **owner** entity (the user / role / client whose access you are changing). So a `realm_admin` in realm A cannot grant a role to a user in realm B, even with an otherwise-valid permission.

A policy bound to a permission must be global or belong to the permission's own realm. Binding a policy of another realm is refused with `400` for every caller, `admin` included, because that realm's administrators could otherwise change or delete a restriction on a permission they do not administer.

### Setting a custom reach

When an `admin` assigns a permission, the realm reach can be set per grant: via the API (`realmScope` on the create/update payload of `role-permission`, `user-permission`, `client-permission`) and in the UI (the **Realm Scope** selector beside the policy selector on a permission assignment). A restricted actor's chosen reach is always **capped to its own ceiling**: it can narrow but never widen. To scope a grant to a *specific set* of realms, set `realmScope: any` and attach a `policyId` ATTRIBUTES policy `{ realmId: { $in: ["…"] } }` on top.

## Permission Evaluation

When a permission is checked, the following flow applies:

1. Look up the requested permission
2. If the permission has no policies attached → **allow** (unrestricted)
3. If the permission has policies attached → evaluate all policies, combining results with the permission's `decisionStrategy`
4. Enforce the realm reach of the grant that conferred the permission: the grant's [`realmScope`](#realm-reach-realmscope) against the target resource's realm
5. If that grant also carries a **junction policy** (`policyId`), evaluate it as a further restriction
6. The permission's policies pass **and** the realm reach matches **and** any junction policy passes → **allow**; any required factor fails → **deny**

### Pre-checks and data availability

Many operations check a permission **twice**: a cheap pre-check before doing any work
(is this actor allowed to attempt the operation at all?) and a full check once the
concrete data (the loaded record, the validated payload) is available.

Policy evaluation is aware of this: a policy whose input data is not known yet (for
example an attribute condition before the record is loaded) is treated as **pending**
rather than failed. Pending policies pass the pre-check and are decided in the full
check. Only a policy that already fails with the information available (e.g. an
identity-type restriction) denies at the pre-check. This holds for arbitrarily nested
and inverted policy trees, so an inverted (`invert: true`) policy never causes a
spurious early denial.

## Decision Strategy

When a permission has multiple policies attached, the `decisionStrategy` on the permission controls how results are combined:

| Strategy | Behavior |
|---|---|
| **unanimous** (default) | All attached policies must pass |
| **affirmative** | At least one attached policy must pass |

The decision strategy is set per permission. Most built-in permissions use `unanimous`: all policies in `system.default` must pass.

## Junction Policies

Permission assignments (role-permission, user-permission, client-permission) carry two independent controls on the junction table:

- **`realmScope`**: the coarse [realm reach](#realm-reach-realmscope) of the grant (`own` / `ownOrNull` / `any`). This is how the built-in `realm_admin` is confined to its own realm and `admin` reaches every realm.
- **`policyId`**: an optional **junction policy** that adds a further restriction on top of the permission's own policies, e.g. an ATTRIBUTES policy `{ realmId: { $in: ["…"] } }` to limit a grant to a specific set of realms.

Both are evaluated as additional, ANDed factors: the holder must satisfy the permission's own policies, the grant's `realmScope`, **and** any junction `policyId`. Only an unrestricted (`any`, policy-free) actor may attach an explicit `policyId`; a restricted actor inherits its own grant's policy, so it cannot detach a restriction to widen access.

## Privilege Escalation Prevention

Authup prevents privilege escalation through two mechanisms:

### Superset Check

When assigning a role to an identity (user or client), the system verifies that the assigning actor
owns **at least** what the target role confers. The check is grant-by-grant and policy-aware:
for every grant the target role contains, some grant of the actor must **cover** it:

- the actor grant's [realm reach](#realm-reach-realmscope) must be at least as wide
  (`own` cannot confer `any`), and
- an unrestricted actor grant covers anything; a policy-restricted actor grant covers a
  target grant only when both carry the **same** policy configuration. Two *different*
  restrictions are never assumed to overlap: the check fails closed.

This means an `admin` (every permission at `any`, policy-free) can assign any role, while a
`realm_admin` (confined to `own`/`ownOrNull` reach) cannot assign the `admin` role: the
admin role confers wider reach than the realm_admin owns.

A holder of `permission_update` (policy-free, or bound to exactly one non-inverted `clientMatch` policy such as `system.client_owned`) manages the permissions it may update: it can assign a role carrying them and bind them directly to a user, client or role without holding them itself. This works through any client's token. A `realm_admin` can therefore bind any permission of its realm.

The built-in `client_admin` role holds the create, read, update and delete permissions of permissions, roles and their assignments (role-permission, user-permission, user-role, client-permission, client-role) at `own` reach, each bound to `system.client_owned`. It manages the permissions and roles a client owns, and nothing else. A client holding it can pass it on to another client, which then manages its own definitions; revoking the role from the first client does not revoke it from the second.

The actor's grants are the ones its token reaches. A user's permissions and roles owned
by a client apply only through a token issued to that client, so through another client's
token the user cannot pass them on by holding them. A manager of those permissions (see
above) still can. Basic authentication, a password
grant sent without a client and the served console's session cookie are not narrowed.

### Junction Policy Propagation

When creating any permission binding (role-permission, user-permission, client-permission),
the system caps the new grant by the actor's own grant for that permission:

- the new binding's `realmScope` is limited to the reach the actor itself holds
  (narrowing is allowed, widening is not), and
- if the actor's own grant is policy-restricted, that **actor's** policy is propagated
  onto the new binding.

Only an unrestricted actor (reach `any`, no junction policy) may attach an explicit
`policyId` of its own choosing. This prevents restricted actors from creating permission
bindings that are broader than their own access.
