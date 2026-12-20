# Custom Policy Types

Authup ships policy types for identities, attributes, realms, clients, dates and times.
When a deployment needs another rule (an IP allowlist, an entitlement system of its own),
it adds a **policy type**: a module that defines how the type's options are validated
and how a policy of the type decides.

A policy type is code. It is registered through the configuration, never over the API,
and it runs in the server process with the server's privileges: load only modules you
trust.

## Writing a type

A module's default export is one definition, or an array of them, built with
`definePolicyType` from `@authup/access`:

```typescript
// policy-types/ip-list.ts
import { definePolicyType } from '@authup/access';
import { createValidator } from '@validup/zod';
import { defineSchema } from 'validup';
import { z } from 'zod';

export default definePolicyType({
    type: 'ipList',
    validator: defineSchema()
        .mount('ips', createValidator(z.array(z.string()).min(1)))
        .mount('note', { optional: true }, createValidator(z.string()))
        .build(),
    evaluator: {
        async evaluate(value, ctx) {
            return { success: value.ips.includes(ctx.data.get('ip')) };
        },
        requires: () => ['ip'],
    },
    data: {
        ip: { kind: 'value', schema: { type: 'string' } },
    },
});
```

- `type`: the name stored on the policy. It starts with a lowercase letter and holds 3
  to 64 letters and digits. It must not be the name of a built-in type.
- `validator`: a [validup](https://github.com/tada5hi/validup) container for the type's
  options. Authup validates every policy of the type with it before storing it, and the
  admin console builds the type's form from its description (`container.describe()`), so
  an option it cannot describe shows as a JSON field. Mount an optional option
  with `{ optional: true }`: a cleared form field sends `null`, which counts as no value.
  `invert` is added for you unless the container mounts it.
- `evaluator`: decides a policy. `requires()` names the data keys it needs; when one
  is missing the policy is pending instead of failing. A policy that cannot be decided
  answers `{ success: false, unevaluable: true }`. `invert` is applied to the outcome
  for you: the evaluator is handed the policy without it.
- `data`: the data keys the evaluator reads, so a UI can ask for them.

## Registering a type

Name the module in `policyTypes`, as a path (relative to `rootPath`) or a package name:

```yaml
core:
  policyTypes:
    - ./policy-types/ip-list.ts
    - '@acme/authup-policy-types'
```

```bash
POLICY_TYPES=./policy-types/ip-list.ts,@acme/authup-policy-types
```

The server fails to start when a module cannot be loaded, exports no definition, or
defines a type that a built-in type or another module already defines.

A policy stored with a type no module registers anymore denies. The server logs one
warning per such type at startup, with the number of policies using it.

## Remote decisions (AuthZEN)

A `remote` policy hands its decision to a policy decision point (PDP) that speaks the
[AuthZEN Authorization API 1.0](https://openid.net/specs/authorization-api-1_0.html).
Configure each PDP under a name. A policy refers to the name, never to a url, so writing
a policy cannot make the server request an address of its choice:

```yaml
core:
  policyEndpoints:
    pdp:
      url: https://pdp.example/access/v1/evaluation
      timeout: 2000   # ms, default 2000
      cacheTtl: 0     # ms, default 0 (off)
      auth:
        type: oauth2
        tokenUrl: https://idp.example/token
        grantType: client_credentials   # or password
        clientId: authup
        clientSecret: <secret>
        scope: authzen                  # optional
```

Without a configuration file, set the same map as a JSON document:

```bash
POLICY_ENDPOINTS='{"pdp":{"url":"https://pdp.example/access/v1/evaluation","auth":{"type":"bearer","token":"<token>"}}}'
```

The environment replaces the file's map as a whole.

`auth` is optional. `type: bearer` sends a fixed `token`. `type: oauth2` obtains a token
from `tokenUrl` and reuses it until shortly before its `expires_in` runs out; when the PDP
answers 401, the token is discarded and the request is sent once more with a new one. A
client secret is sent as HTTP Basic. The password grant (`username`, `password`) is
deprecated by OAuth 2.1: prefer client credentials where the PDP's authorization server
offers them. A failed token request denies like any other failure.

The `remote` type exists only when at least one endpoint is configured. Its options:

| Option | Description |
|---|---|
| `endpoint` | The name of a configured PDP. Any other name is refused on write. |
| `resource` | The resource type the PDP is told about. When set, or when `properties` lists a field, the record must be present before the PDP is asked. |
| `properties` | Fields of the record sent as resource properties. None by default: the record may be a write payload carrying a secret. A credential field or one authup withholds from its own reads (`password`, `secret`, `clientSecret`, `email`, ...) is refused on write, whatever the resource. |
| `requires` | Further data keys that must be present before the PDP is asked. |

Each evaluation sends one access evaluation request:

- `subject`: the identity (`type`, `id`, and `realmId` / `clientId` as properties);
- `action.name`: the name of the permission being evaluated;
- `resource`: `resource` as type, the record's `id`, and the listed `properties`;
- `context`: every other data key of the evaluation, as given, so a check request must carry no secret
  there. The identity's grants are never sent.

The PDP's boolean `decision` is the outcome, with `invert` applied. A timeout, a
transport error, a status other than 200 or an answer without a boolean `decision`
denies, and the server logs a warning. A `remote` policy has no query form, so a list
read asks the PDP once per row; `cacheTtl` reuses a decision for an identical request. The batch
authorization check reports an answer built from a remote decision as current for `cacheTtl`, at least
one minute, so a console asks again after that; an answer built from a failed request is retried after
one minute.
A PDP that does not answer (a timeout, a network failure, a 502, 503 or 504) is not asked about the
same subject again for 5 seconds: those evaluations deny at once, so a list read waits out one timeout
and not one per row.
Decisions are cached in the process, not shared between replicas.

A resource server that evaluates the catalog itself registers the same type against the
same PDP:

```typescript
import { PolicyDefaultTypes, buildPolicyTypeRegistries, createRemotePolicyType } from '@authup/access';

const registries = buildPolicyTypeRegistries([
    ...PolicyDefaultTypes,
    createRemotePolicyType({
        endpoints: { pdp: { url } },
        // the Authorization header per endpoint; invalidate is called after a 401
        authorization: { get: async () => `Bearer ${await mintToken()}`, invalidate: () => forgetToken() },
        // record fields of your own no policy may send; credential fields never are
        withheldProperties: ['iban'],
    }),
]);
```

The default client dials through the proxy the environment names (`HTTPS_PROXY`,
`HTTP_PROXY`); pass `proxy` to name another one, or `proxy: false` to dial directly. For
mTLS or another HTTP stack, pass a hapic `transport`, e.g.
`new FetchTransport({ fetch })` with a `fetch` bound to your agent or dispatcher.

## Resource servers

The authorization catalog (`GET /authorization`) carries policies of every type, and
`meta.policyTypes` names the custom types the server registers. A resource server that
evaluates the catalog itself needs the same definitions, or every policy of the type
denies:

```typescript
import {
    PolicyDefaultTypes,
    buildPolicyTypeRegistries,
    createAuthorizationEvaluator,
} from '@authup/access';
import ipList from './policy-types/ip-list.ts';

const evaluator = await createAuthorizationEvaluator(
    { catalog, grants, identity },
    buildPolicyTypeRegistries([...PolicyDefaultTypes, ipList]),
);
```

Publishing the definitions as a package lets the server and every resource server
load the same code.
