# Policy Engine

The policy engine lives in `packages/access` and is consumed by `apps/server-core`
(request authorization), `packages/client-web-kit` (UI permission checks) and any
downstream application. This page explains its evaluation model and how to extend it:
read it before touching `packages/access/src/policy/**` or the server-core evaluator in
`apps/server-core/src/core/security/policy/`.

## Two-layer evaluation

A permission check evaluates two layers, both of which must pass:

1. **Permission-level policies**: the policies attached to the permission itself via the
   `auth_permission_policies` junction (for built-in permissions, usually the
   `system.default` composite: `system.identity` + `system.permission_binding`).
2. **Per-grant factors**: enforced inside `system.permission_binding` (the server-core
   `PermissionBindingPolicyEvaluator`): each grant's coarse realm reach (`realmScope`)
   and its optional junction policy (`policyId`). An actor's multiple grants for one
   permission form a **disjunction**: access is granted iff some grant passes both of
   its own factors.

A permission definition is identified by `(name, realmId, clientId)`, the unique key of
`auth_permissions`: a realm's or a client's `report_export` is a different permission than
the global one. The `realmId` and `clientId` of an evaluation context name that DEFINITION;
the realm of the resource the permission is attempted on travels separately, under the
`realmMatch` data key, and is what a grant's `realmScope` is matched against. The two
consumers outside the server keep the same split: `createAuthorizationEvaluator` reads the
catalog's definitions by their owner, and `createAuthorizationCheckEvaluator` keys the
`POST /authorization/check` verdicts by `(name, realmId, clientId)`, so a bare name matches
the global definition only and the kit's `usePermissionCheck({ name, realmId, clientId })`
asks for an owned one by its owner's ids. Which owned definitions the route evaluates at all
is the request's `realms` / `clients` selectors; the kit asks for `granted` on both, the
owners of every definition the identity holds a grant of plus its own realm and token
client, so a grant of a definition another realm owns reaches the console.

## Tri-state evaluation

The engine is tri-state: a policy settles **true**, settles **false**, or stays
**pending** when the data it needs is not in the evaluation bag yet
(`PolicyEvaluationResult.pending`, riding on `success: false` so any consumer that
ignores the flag fails closed).

- Every evaluator declares its data needs via `requires?(value)`: the `PolicyData` keys
  it needs before it can settle (e.g. `identity`, `attributes`). The engine checks the
  declaration **before** invoking the evaluator; a missing key yields a pending
  `DATA_MISSING` result instead of an evaluation against missing data.
- The composite algebra treats pending children as *unknown*: they are never counted and
  never masked to a settled value, and the composite settles despite them only when no
  resolution could change the outcome. `invert` is **never applied to a pending result**.
  Unknown stays unknown under negation.
- An inverted composite with an `attributeNames` policy below it hands `invert` down to its
  children (`not(a and b)` is `not(a) or not(b)`), because that policy inverts per name.
  Inverting the settled result would let more names widen the reach (#4217).
- `preEvaluate` (the pre-flight gate) is *derived* from data availability: it passes
  `pendingPolicies: 'permit'`, so a pending tree passes the gate unless it can only still
  fail (`reachable: 'fail'`, below); a tree that settles false or is not evaluable denies.
  The full `evaluate()` with the enriched bag remains the authority (pending ⇒ deny
  there).
- A policy that cannot be evaluated at all reports `unevaluable` (#3817), again on
  `success: false` and never together with `pending` or a `condition`: no type, no
  evaluator, a throwing evaluator or validator, a childless composite, an unparsable
  attributes query, or data a check needs that is missing without being declared (a
  permission-binding check without an identity or without a grant list). `invert` is
  never applied to it, the pre-gate never permits it and `compile` drops it. An identity
  with `grants: []` is a known fact: that check settles false. A fail-closed mode switch
  was rejected; the engine applies the rule always.
- A composite (or a permission-binding node over its grants) with a pending child next to
  an unevaluable one stays pending and reports `reachable`: `'pass'` when it can still
  pass but never fail, `'fail'` when it can still fail but never pass, absent when both
  are open. It is unevaluable only when no child pends or no settled outcome is left.
  A grant term is `reach AND policy`: with an unevaluable policy and a realm reach that
  is still open (a query build) it can still fail, for a row out of reach, so the node
  pends on it.
  `invert` swaps `reachable` and never touches `success`; a `consensus` composite never
  narrows. `compile` drops a pending `'fail'` like a settled false and answers `post` for
  any other pending tree without a condition. An evaluator never sets `reachable` itself:
  the composites derive it, and the engine drops it from a result that is not pending.
- Under `withConditions` a pending result states two exact conditions (#3825):
  `condition`, the rows it passes for, and `failCondition`, the rows it fails for. A row
  in neither is one it could not be evaluated for. `invert` swaps the two, so a negating
  parent never reads such a row as a failure, and a condition may sit next to an
  unevaluable term. A result that can only still fail carries no `condition`, one that
  can only still pass no `failCondition`. An absent side is unknown, never "everything
  else": the engine derives `failCondition` as `not(condition)` only for a leaf it lowers
  itself through `toCondition`, and takes a result an evaluator returned as stated.

There is **no hand-maintained exclusion list** anymore. A new policy type places itself
by shipping `requires()`, with zero engine edits.

## Condition lowering (WHERE pushdown)

An evaluator may additionally implement `toCondition?(value, ctx)`: express the policy
as a rapiq `ICondition` over row attributes, partial-evaluated against the knowns bag
(e.g. the actor's realm baked into a realm-match condition). The contract is
**exactness**: a row satisfies the condition iff the policy settles true with that row's
attributes. Return `null` (or throw) when a configuration is not expressible. It then
stays a per-row post-check, which is always sound.

Lowering rides the same evaluation walk, opt-in via the evaluation-context flag
`withConditions` (default off, so `evaluate`/`preEvaluate` hot paths never pay it): the
engine attaches `result.condition` and its negation as `result.failCondition` when a leaf
pends, and the composite composes both sides structurally: settled children drop out as
identity elements, `AND`/`OR` residuals compose **all-or-nothing per side** (pushing a
single `OR` disjunct would wrongly exclude rows), and `invert` swaps the two sides. The
leaf's fail side is rapiq's `not()` of its condition
(null-inclusive complement, so pushdown and in-memory post-checks agree on null-bearing
rows).

## Adding a policy type

1. Create `packages/access/src/policy/built-in/<name>/` with `types.ts` (config type),
   `validator.ts`, `evaluator.ts` (+ barrel `index.ts`), mirroring an existing sibling.
2. The evaluator implements `IPolicyEvaluator`:
   - `evaluate(value, ctx)`: settle against the bag; use `maybeInvertPolicyOutcome`
     only on genuine outcomes (never on non-evaluations or pendings); answer
     `{ success: false, unevaluable: true }` for a configuration or data that makes a
     decision impossible. Never write into the policy you are handed.
   - `requires(value)`: the data keys the config needs; may be config-dependent (see
     the realm-match evaluator's scope vs. attribute mode).
   - `toCondition(value, ctx)`: optional, only when the policy is expressible over row
     attributes.
   - a policy whose verdict depends on the real clock reports the next instant it could
     change through `ctx.transitions?.report(at)` inside `evaluate()`, as the `date` and
     `time` evaluators do; that is how `POST /authorization/check` derives its `max-age`.
3. Register the type in `BuiltInPolicyType`, `BuiltInPolicyTypeMap`
   (`built-in/types.ts`) and
   `PolicyDefaultEvaluators` (`policy/built-in/defaults.ts`), and declare the data keys it reads in
   `policy/built-in/definitions.ts`. A deployment adds a type without any of this, through
   `definePolicy` and the `policyTypes` config key (see the deployment guide
   *Custom Policy Types*).
4. Server-side persistence: add the config's attribute validators in
   `@authup/core-kit`'s policy validator so the API can persist it, and extend the kit's
   policy form components for the UI.
5. Tests live in `packages/access/test/unit/policy/`: pin settled/pending/unevaluable/inverted
   behavior, and when `toCondition` exists, pin **semantic parity**: compile the
   condition with `@rapiq/adapter-memory` and assert the predicate equals full evaluation row by
   row (see `to-condition.spec.ts`).

## Where things live

| Concern | Location |
|---|---|
| Engine, tri-state gate | `packages/access/src/policy/evaluation/engine/module.ts` |
| Built-in evaluators | `packages/access/src/policy/built-in/*/evaluator.ts` |
| Composite algebra | `packages/access/src/policy/built-in/composite/evaluator.ts` |
| Permission evaluator (`evaluate`/`preEvaluate`) | `packages/access/src/permission/evaluator/module.ts` |
| Grant aggregation & dominance | `packages/access/src/permission/grant/` |
| Realm reach (`realmScope`) | `packages/access/src/realm-scope/` |
| Server-core binding evaluator (Layer 2) | `apps/server-core/src/core/security/policy/evaluator.ts` |
| Catalog and batch check consumers | `packages/access/src/authorization/` |
| Batch check (`POST /authorization/check`) | `apps/server-core/src/core/authorization/check.ts` |

The authoritative, always-current deep-dive is the repository's agent documentation:
[`.agents/architecture.md`](https://github.com/authup/authup/blob/master/.agents/architecture.md)
(sections *Policy-Permission Model* and *preEvaluate is derived from data availability*).
