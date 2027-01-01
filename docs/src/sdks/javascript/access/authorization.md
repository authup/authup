# Authorize resources with the authorization catalog

`GET /authorization` answers the identity-free authorization catalog
(`AuthorizationCatalog`, exported by `@authup/access`): every
permission definition with the policies bound to it, and each policy tree once.
The grants an identity holds ride the introspection response as `permissions`,
one entry per grant with its realm reach and its junction policy ids. Together
with the identity that introspection names, that is the data a console or a
resource server needs to evaluate Authup's decisions outside the Authup process.
Reading the `name` of each entry alone is not enough for resource authorization.

## Read the catalog and the grants

The catalog endpoint is gated exactly like `GET /permissions`: the credential
must hold `PERMISSION_READ`, `PERMISSION_UPDATE` or `PERMISSION_DELETE`, and
any other authenticated credential is answered 403. A resource server therefore
fetches it with its own client credential, never with the end user's bearer:
the catalog is identity-free, so the user's grants say nothing about reading
it, and one `client-permission` row binding `permission_read` to the resource
server's client is all it needs.

**Bind that grant at `ownOrNull` or wider.** The default realm scope of a
junction is `own`, which does not reach a global row, and every permission is
bound to the global `system.default` policy, so a credential granted the family
and nothing else reaches no definition at all and is answered 403 rather than a
document that denies everything.

What you get back is narrowed to your own realm reach, the way those two reads
are narrowed. Reach removes the policy configuration rather than the entry: a
definition outside your reach arrives with `policies: null` and denies, and a
policy tree outside it arrives as a node no consumer can project, which turns
a grant naming it into one that cannot be evaluated. A foreign realm's definitions therefore still appear,
carrying their `name`, `realmId`, `clientId` and `decisionStrategy` with no
policies, so that an absent definition keeps its one meaning: your copy is
older than the server's. Cache the answer per credential rather than per
process, and give a resource server serving several realms a credential whose
reach covers them.

**A 403 is not a catalog, and what to do with it depends on who you are.** A
console falls back to gating on the entry names alone, which is coarser than
the catalog-backed evaluator: it ignores realm reach and junction policies, so
a check a catalog-backed session denies passes there. That is deliberate for a
console, whose gating is advisory (the server enforces every decision, and the
user who lacks the permission family is the one whose custom roles a deny-all
would blank the UI for), and it is the gating every console user had before the
catalog existed. A resource server must never do it: it fails closed on a
missing catalog, which is why it reads one with its own client credential
rather than with the user's.

The grants and the identity come from the introspection you already run:
`POST /token/introspect` for a bearer, `GET /sessions/@me/introspect` for a
console session. `permissions` is the grant list; `sub`, `sub_kind`, `realm_id`
and `realm_name` are the identity. The grant list is what a request made with
the token evaluates, so a token whose `scope` lacks `global` reports an empty
list: the server evaluates such a token with no grants, and an evaluator built
from the introspection reaches the same verdict without knowing the scope rule.

```typescript
import {
    BuiltInPolicyType,
    PolicyData,
    createAuthorizationEvaluator,
    isAuthorizationCatalogStaleError,
} from '@authup/access';

// `client` authenticates with the resource server's own client credential,
// which holds permission_read; only the introspection speaks for the user.
const catalog = await client.authorization.get();
const introspection = await client.token.introspect({ token: accessToken }, {
    authorizationHeader: { type: 'Bearer', token: accessToken },
});

// An inactive token still names its subject, and it reports no grants at all.
// Building an evaluator from it would authorize every definition that carries
// no binding check, so refuse the credential before you build one.
if (!introspection.active) {
    throw new Error('The access token is not active.');
}

const authorization = await createAuthorizationEvaluator({
    catalog,
    grants: introspection.permissions ?? [],
    identity: {
        id: introspection.sub,
        type: introspection.sub_kind,
        realmId: introspection.realm_id,
        realmName: introspection.realm_name,
        // a client subject is its own client; a user's own clientId is not a claim
        clientId: introspection.sub_kind === 'client' ? introspection.sub : null,
    },
});
```

`createAuthorizationEvaluator` refuses an identity with no grant list, so the
inactive case above cannot reach it by omission: an identity holding no grant
passes an explicit empty array.

The response is `Cache-Control: private, no-cache`: keep it in your own process
and refetch it when `createAuthorizationEvaluator` throws an error
`isAuthorizationCatalogStaleError` recognizes, which means a grant names a
definition or a policy the cached copy does not carry. Use that guard rather
than `instanceof`: a tree resolving two copies of `@authup/access` breaks the
class identity and turns the one recoverable state into an unrecoverable one.
The grants come from a fresh
introspection, so a definition created after the catalog was cached (an Authup
upgrade adding permissions, a `POST /permissions`) or a junction row created
since reaches you through that error and nothing else. An evaluator is per
subject, because its grants and its identity are; the catalog behind it is
shared. A revoked grant is visible on the next introspection.

## Evaluate one resource

```typescript
await authorization.evaluate({
    name: 'event_read',
    // These name the PERMISSION definition, not the resource's realm.
    realmId: null,
    clientId: null,
    data: new PolicyData({
        [BuiltInPolicyType.REALM_MATCH]: event.realmId,
        [BuiltInPolicyType.ATTRIBUTES]: event,
    }),
});
// Resolves on allow; throws on denial.
```

For an anonymous caller omit `identity` and `grants`. No identity data is
injected and no grant is bound, so only a definition whose policies need no
identity can pass (a `date` or `time` policy alone, or an empty definition
layer), exactly as on the Authup server; a definition bound to `system.default`
denies. Grants supplied without an identity are refused.

`options.decisionStrategy` is forwarded; the policy include, exclude and
pending options are refused.

Reach is enforced by the `permissionBinding` node in the permission's
definition policies (`system.default` on every provisioned permission). A
permission whose definition carries no binding check is unrestricted, grants
included, so `allow` can also mean that the permission has no policy layer at
all. Keep `core.permissionsDefaultPolicyAssignment` on for `realm_scope` to
mean anything.

The `REALM_MATCH` key follows the same three-way rule the Authup server applies
to its own entities. A resource that carries a realm column passes its value:
the realm id, or `null` for a global row. A resource with no realm dimension
passes no key at all, and reach neutral-passes for it. The trap is a resource
that has a realm column whose value you forget to pass: reach then
neutral-passes as if the resource were realm-less, so pass the column whenever
it exists, `null` included. `own` admits the actor's realm only; `ownOrNull`
also admits global rows; `any` admits every realm; `none` admits none. A
realm-less actor cannot satisfy `own` or `ownOrNull`. Master-realm membership
adds no bypass.

`preEvaluate` and `preEvaluateOneOf` are the pre-gate for a request whose row is
not loaded yet: a pending policy passes, and reach settles only when `REALM_MATCH`
is present. `evaluate` requires every named permission, `evaluateOneOf` any.

## Filter collections before pagination

```typescript
const compiled = await authorization.compile({ name: 'event_read' });

switch (compiled.verdict) {
    case 'allow':
        break;
    case 'deny':
        // Return no rows and total: 0.
        break;
    case 'conditional':
        // AND compiled.condition into BOTH the row query and its count query,
        // using the corresponding rapiq adapter, BEFORE offset/limit.
        break;
    case 'post':
        throw new Error('This collection query requires unsupported policy evaluation.');
}
```

`condition` is a rapiq condition over row attributes; grant reach targets the
`realmId` column, or another column named with
`compile({ name, realmAttributeName })` when your rows carry their realm
elsewhere. Naming one is conservative about the rest of the grant: a junction
policy is then left to `post` instead of being lowered, because a caller whose
rows carry their realm elsewhere may not carry that policy's other fields
either, and Authup cannot tell the two apart. If your rows do carry them and you
want the pushdown, leave the option unset and map the realm column in your query
adapter instead. Call `compile` without `realmMatch` or `attributes` data. A
pending policy that cannot be lowered produces `post`, never an unrestricted
query.

## Keep the definitions apart from the grants

The permission definitions belong to your app, the grants to an identity.
`createAuthorizationEvaluator` resolves both on every call. When the decision
is made later or elsewhere (a stored job, a worker, a browser), or when you
want to resolve the definitions once for many requests, build the two lists
yourself and evaluate them through a factory.

```typescript
import {
    buildAuthorizationDefinitions,
    buildAuthorizationGrants,
    createAuthorizationEvaluatorFactory,
} from '@authup/access';

// where the catalog is at hand: once per catalog read, no identity needed
const definitions = await buildAuthorizationDefinitions(catalog);

// where the introspection is at hand: once per identity.
// Build them for an ACTIVE introspection only, as above: the builder reads a
// missing grant list as an empty one, and it cannot refuse an inactive token
// the way `createAuthorizationEvaluator` does, since it sees no identity.
const grants = await buildAuthorizationGrants({
    catalog,
    grants: introspection.permissions ?? [],
});

await store.save(JSON.stringify({ definitions, grants }));

// later, possibly in another process: once per app
const factory = await createAuthorizationEvaluatorFactory({ definitions });

// per request
const authorization = await factory.create({ ...identity, grants });
```

Both lists are `Grant[]`: one entry per definition and one per grant, plain
data that shares no object with the catalog and survives a JSON round trip.
How you store the pair is yours to decide. The builders apply the catalog
rules above (a stale grant throws, a definition carried with `policies: null`
is left out and denies, a duplicate permission namespace is refused), so the
same catalog, grants and identity answer the same way through a factory as
through `createAuthorizationEvaluator` (for a custom policy type, within the
limits below). One case differs: a definition left out is unknown to the
factory, so it denies and is not asked of `decisionPoints`, which
`createAuthorizationEvaluator` does for a definition it cannot project.

`factory.create()` without an identity is the anonymous caller. An identity
without `grants` holds none.

With an `AuthorizationCatalogCache`, build both over one read, with the
options the cache hands over:

```typescript
const { definitions, grants } = await catalogCache.withCatalog(async (catalog, options) => ({
    definitions: await buildAuthorizationDefinitions(catalog, options),
    grants: await buildAuthorizationGrants({ catalog, grants: introspection.permissions ?? [] }, options),
}));
```

The stored lists are untrusted input, and the factory treats them that way:

- A malformed list throws a validation error naming the member at fault,
  under `definitions` from `createAuthorizationEvaluatorFactory` and under
  `identity` from `create`. `isGrant` checks a single entry.
- Every policy tree is projected again under your validators, the definitions
  once when the factory is created, the grants on each `create`. A definition
  whose tree does not project denies. A grant's tree is projected partially:
  only the part that does not project becomes a withheld node, and a composite
  around it still decides from its other children. A grant whose tree carries
  a permission-binding check is kept as it is. A grant is never left out for
  either reason, so an inverted `permissionBinding` check never reads it as a
  missing grant.
- A grant is evaluated under the permission of the definition it names, so a
  stored grant cannot disagree with it on `decisionStrategy`. A grant naming no
  definition is left out.
- `realmScope` on a definition is refused: the definition layer applies no
  reach, so honouring it would allow what the server denies.

Definitions and grants may come from different catalog reads. A grant then
meets the definition as it is now and keeps the restrictions of its own it was
built with, a policy that was changed since included. Rebuild the grants of an
identity from a fresh catalog and introspection when its permissions or a
policy they name change, or after an age you choose.

In the stored lists, a `Date` at the top level of a policy node (`date`,
`time`) is stored as epoch milliseconds, and a `RegExp` under `$regex` as its
slash literal (`"/^adm/i"`). Any other value JSON cannot carry (a nested
`Date`, a `RegExp` elsewhere, a `bigint`, a non-finite number, a function, a
class instance, `undefined` in an array) makes its tree unstorable: a
definition naming it is left out and denies, and a grant naming it keeps a
withheld node in its place. Nothing throws. `createAuthorizationEvaluator`
stores nothing: it hands the evaluators the validator output unchanged, a
`Date` included. To be evaluated through a factory, a custom policy type must
therefore accept a number wherever it accepts a `Date`, and its validator must
accept its own output, since the factory projects a stored tree again. A type
that does not still evaluates through `createAuthorizationEvaluator`; through
a factory, the definitions using it deny.

**Self-contained bindings.** A factory whose identities carry no `grants`
evaluates a flat list: definitions sharing a name are ORed, and the policies
of one combine under its `decisionStrategy`. When grants are given next to
definitions sharing a namespace, each grant is evaluated under the first of
them. A flat list has no grant layer: an identity evaluated against it holds
nothing, so a `permissionBinding` node (as `system.default` carries one)
fails in it, and an inverted `permissionBinding` node passes for every
identity. What the definition answers follows from that node and the other
policies it is combined with. Lists derived from the catalog must go through
the two builders, which keep both layers.

## Pass grants on to a token

A token that acts as its holder must never pass a check the holder fails.
Three functions decide which grants may be passed on:

```typescript
import { isGrantCovered, normalizeGrant, resolveDelegableGrants } from '@authup/access';

// the widest grants the holder may pass on
const held = await resolveDelegableGrants(definitions, grants);

const asked = await normalizeGrant({ permission: { name: 'post_update' }, policies: [{ type: 'attributes', query: { team: 'news' } }] });
const isAllowed = held.some((grant) => isGrantCovered(grant, asked));
```

A grant is covered by ONE grant of the holder: the same permission, no further
reach, and every restriction of that grant and of the permission's definition.
It may add more. A grant whose permission has no definition or several, or
with a policy type the function does not know, is not passed on.
`normalizeGrant` throws a `ValidupError` for what is no grant.

## Catalog and grant contract

The catalog (`GET /authorization`):

- `policies`: every policy tree a definition or a grant can name, keyed by the
  tree's id and present once. A node carries its `type`, its configuration
  keys, `invert` and, for a composite, its `children` inline. It is the output
  of that type's validator: no entity columns.
- `permissions`: one entry per definition with `name`, `realmId`, `clientId`,
  `decisionStrategy` and the definition's `policies` (ids), sorted by
  permission key. The catalog is camelCase like every key Authup defines; the
  grants below stay snake_case because they ride the introspection response.
- Nullable fields are required. An empty `policies` list means no restriction
  at that layer. `policies` is `null` when the server could not project one of
  the definition's trees (a policy type the catalog does not carry, or a
  configuration its validator refuses): the definition exists, the evaluator
  denies it and drops every grant of it until the policy is fixed. Such a
  definition is carried rather than left out, so that a definition absent from
  the catalog can only mean a copy older than the definition.
- A junction policy tree the server could not project travels with only the
  part it could not project as a withheld node, and the introspection still
  lists the grant that names it. The evaluator settles such a grant where the
  rest of the tree decides it and reads it as one that cannot be evaluated
  where it does not, exactly as the server does. A tree the server withholds
  for realm reach travels as one withheld node.
- A tree YOUR copy of `@authup/access` cannot project is read the same way: a
  policy type newer than that copy, or a configuration its validator refuses,
  denies the definitions that reference it, and in a grant that names it only
  the part that cannot be projected is withheld
  (`projectAuthorizationPolicyPartially`, next to the all-or-nothing
  `projectAuthorizationPolicy` a definition tree uses). It never takes the other permissions down with it. Upgrade `@authup/access`
  after the server, and expect the permissions using a newly added policy type
  to deny until you do.

The grants (the introspection response's `permissions`):

- One entry per grant, so a name may repeat when the identity holds it through
  several junction rows.
- For a user, only the grants that apply through the INTROSPECTED token's
  client are listed: a permission owned by another client is absent, and so is
  everything a role owned by another client carries. Build one evaluator per
  token rather than sharing one across tokens issued to different clients.
- `name`, `realm_id` and `client_id` name the definition. `realm_scope` is the
  grant's own reach, `own` when absent. `policies` are the ids of the junction
  policy trees, resolved against the catalog; empty means no junction policy.
- A grant naming a definition the catalog lacks, or naming a policy the
  catalog lacks for a definition it carries, throws a stale error: the copy
  you hold predates the definition or the junction row, so refetch the catalog
  and build again. A grant naming a definition carried with `policies: null`
  is left out and denies, and its own policy ids are never resolved, so that
  case never reports stale. A grant whose junction policy contains a
  permission-binding check is kept as a grant that cannot be evaluated, and one
  your copy cannot project in full keeps the part it can: it is never left
  out, so an inverted `permissionBinding` check never reads it as a missing
  grant.

`createAuthorizationEvaluator` rejects missing fields, a definition referencing
an undeclared policy id, a duplicate permission namespace, an identity that is
not a `user` or a `client`, and grants supplied without an identity. It rebuilds the server's own binding model and runs the
same aggregation and evaluators, which is what makes the decisions equal.

## Upgrade order

1. Upgrade the Authup server to a release serving `GET /authorization` and
   reporting grants on introspection.
2. Upgrade `@authup/access` and, for typed access, `@authup/core-http-kit`.
3. Bind `permission_read` to the resource server's own client (one
   `client-permission` row) and fetch the catalog with that credential.
4. Replace name-only checks with
   `createAuthorizationEvaluator({ catalog, grants: introspection.permissions, identity })`.
5. A resource server must fail closed on a missing or malformed catalog and on
   an introspection without a grant list. Do not read the entries' names alone
   there.

## Gating a public client with the batch check

The catalog is gated, and that gate is unsatisfiable for a **public client**: it
holds no secret, so it can obtain no `client_credentials` token and has no
credential of its own to be gated on. Making the catalog anonymous instead
would publish every policy predicate to anyone who can reach the server, so a
public client reads verdicts rather than configuration.

```typescript
const permissions = await client.authorization.check(
    { realms: 'granted', clients: 'granted', targetRealms: 'ownOrNull' },
    { authorizationHeader: { type: 'Bearer', token: accessToken } },
);
// [
//   { name: 'user_read', targetRealms: ['<your realm id>', null] },
//   { name: 'report_export', realmId: '<your realm id>', targetRealms: ['<your realm id>'] },
// ]

const evaluator = await createAuthorizationCheckEvaluator({ permissions, identity });
await evaluator.preEvaluateOneOf({ name: 'user_read' });
// an owned definition is asked for by its owner
await evaluator.preEvaluateOneOf({ name: 'report_export', realmId: '<your realm id>' });
```

`POST /authorization/check` needs no permission and no login (an anonymous
caller is answered too, and only a definition whose policies need no identity
can pass for it). Every body member is optional:

- `names` restricts the check to a subset. Omit it and every definition is
  checked, which is the point: a client that names what it checks has to keep
  that list in step with its own UI, and a name missing from the request fails
  silently as a control that quietly disappears.
- `realms` and `clients` select which DEFINITIONS are evaluated. A definition
  is identified by its name and its owner, so a realm's `report_export` and the
  global one are two permissions. Both default to `[null]`, the global
  definitions only, and both take the same values. `own` is your own realm, or
  the client your token was issued to (nothing without one: a console session,
  Basic). `ownOrNull` adds `null`, the definitions no realm (or no client)
  owns. `granted` adds, on top of `ownOrNull`, the owner of every definition
  you hold a grant of, so a permission another realm or client owns is reached
  without naming its owner. An explicit list is taken as given.
- `targetRealms` is where each selected definition is checked against: `own`,
  `ownOrNull` (the default) or an explicit list, with `null` for the global rows
  every realm shares.

A symbolic selector resolves against your own identity. An explicit list has no
key RESOLVED: each member is evaluated and echoed as you sent it, so the answer
discloses no realm's or client's existence (an unknown id selects nothing) and
you match it against your own input. The one transformation is a duplicate drop,
keeping the first occurrence and the order, since a repeated entry asks the same
question twice. There is no `any`: name the realm you care about. At most 256
names and 4 entries per selector.

Each entry of the answer is `{ name, realmId?, clientId?, targetRealms }`:
`realmId` and `clientId` name the definition's owner and are omitted when null,
and entries are unique by name and owner. A definition that reaches none of the
requested target realms is **absent** from the answer, so absent means denied,
and a check carrying a `realmMatch` for a realm you never asked about denies
too. Ask about the realms your UI will ask about. The evaluator matches an entry
by the `realmId` and `clientId` you pass, so a bare name matches the global
definition only.

Every check that gates an owned permission names its owner by id, and the
record helpers take the same two fields next to the record's own `realm`:

```typescript
await reachesRecord(evaluator, {
    name: 'report_export',
    realmId: '<owning realm id>', // owner of the definition
    realm: report.realmId, // realm of the record
});
```

The kit forwards them too: `usePermissionCheck({ name, realmId, clientId })`,
the `realmId` / `clientId` props of `APermissionCheck`, and a route-meta entry
`{ name, realmId?, clientId? }` in `@authup/client-web-nuxt`.

To gate a control that writes one record, pass the record's realm as well:
`usePermissionCheck({ name, realm: record.realmId })`, with `null` for a
realm-less record. The kit's session answer covers your own realm and `null`;
for any other realm the kit's evaluator asks the route once with
`targetRealms: [realm]` and keeps the answer for the session (until its
`max-age`, when it has one). So a grant reaching every realm keeps the control
for a record of another realm, and one reaching your own realm hides it.
`evaluateRecord(store.permissionEvaluator, { name, realm })` decides the same
way.

The answer is `Cache-Control: private, no-cache`, plus `max-age=N` when a `date`
or `time` policy in an evaluated tree could change a verdict for you: N is the
seconds until the earliest such instant. A permission you are denied counts unless its
policies deny every caller holding no grant for it and you hold none, so the window
of a permission you cannot hold is never disclosed. Refetch then. `client.authorization.checkWithMaxAge`
answers `{ data, maxAge }` for exactly this; `check` keeps returning the bare array.

Two limits to hold on to:

- **It is an upper bound on what may be attempted, never an entitlement.** It
  is a pre-gate, so a grant restricted by a junction policy that needs a
  resource row passes here and is still decided per row on the server. Use it
  for coarse gating of nav items, buttons and routes. A resource server
  deciding access to its own rows wants the catalog, which can evaluate those
  policies against the row and lower a collection query through `compile()`.
- **A bare name means "in at least one requested target realm".** A `realmScope: none`
  grant therefore does not pass, where a realm-less check would let it through.

## Asking authup for a decision (AuthZEN)

authup is an [AuthZEN 1.0](https://openid.net/specs/authorization-api-1_0.html)
policy decision point. `GET /.well-known/authzen-configuration` names its two
endpoints, `POST /access/v1/evaluation` and the batch form
`POST /access/v1/evaluations`:

```typescript
const { decision } = await client.authzen.evaluate({
    subject: { type: 'user', id: '<user id>' },
    action: { name: 'report_export', properties: { realmId: '<owning realm id>' } },
    resource: { type: 'report', id: '<report id>', properties: { realmId: '<realm id>', visible: true } },
    context: { realmMatch: '<realm id>' },
});
```

- `subject` is an identity of this authup, a `user` or `client` by id. It is
  evaluated as authup stores it, with its grants. Asking about anyone but your
  own identity needs `permission_check` reaching the subject's realm (403
  otherwise, 404 for an unknown subject), the rule of `POST /permissions/:id/check`.
  A deactivated subject is always denied.
- `action.name` is a permission; `action.properties.realmId` / `clientId`
  name the definition's owner (omitted: the global definition).
- `resource.properties` is the record. With it the permission is evaluated in
  full, without it as the pre-gate. Every `context` key is evaluation data as
  itself; `identity`, `attributes` and `permissionBinding` are refused there.
- The answer is `{ "decision": boolean }`, `false` for a denial and for a
  pending or unevaluable one. A permission that does not exist is answered
  `false` with `context.error.status` 404, as the check route embeds it. A
  malformed request is 400, an anonymous one 401.
- The batch form (`client.authzen.evaluateMany()`) takes `subject`, `action`,
  `resource` and `context` as defaults each entry of `evaluations` replaces
  key by key, and
  `options.evaluations_semantic` (`execute_all`, `deny_on_first_deny`,
  `permit_on_first_permit`). At most 64 evaluations.
- The answer carries `Cache-Control: private, no-cache`, plus `max-age=N` when
  a `date` or `time` policy could change it, under the batch check's rule. An
  `X-Request-ID` is echoed.

### Forwarding what a resource server cannot evaluate

A local evaluator denies a permission whose tree holds a node it cannot
evaluate: a type the catalog withholds or the resource server does not
register. With `decisionPoints`, it asks authup instead, each decision point in order
until one decides:

```typescript
import { AuthZENPolicyDecisionPoint, createAuthorizationEvaluator } from '@authup/access';
import { createAuthZENCredentialsClient } from '@authup/core-http-kit';

const evaluator = await createAuthorizationEvaluator({ catalog, grants, identity }, {
    decisionPoints: [
        new AuthZENPolicyDecisionPoint({
            client: createAuthZENCredentialsClient({
                client: { baseURL: 'https://authup.example' },
                credentials: { id: '<client id>', secret: '<client secret>' },
            }),
            cacheTtl: 30_000,
        }),
    ],
});
```

Only that permission travels, as one evaluation: the identity as subject, the
permission and its owner as action, the record as resource properties and
every other data key as context. Everything settled locally stays local, a
false included. A timeout (`timeout`, default 2 s), a transport error or an
answer without a boolean decision is reported to that decision point's `onError`
and moves on to the next one; when none decides, the permission denies. A decision is
reused for `cacheTtl` (default off, capped by the answer's `max-age`), and the
expiry reaches a `transitions` sink. A pre-gate forwards without the record; a
full evaluation forwards only with one, and `compile` answers `post` for such
a permission so it is decided per row. Concurrent forwards travel as one batch.
The resource server's client needs `permission_check`, since it asks about its
users.
