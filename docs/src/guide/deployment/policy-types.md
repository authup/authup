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
import { z } from 'zod';

export default definePolicyType({
    type: 'ipList',
    options: z.object({
        ips: z.array(z.string()).min(1),
    }),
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
  to 128 letters and digits. It must not be the name of a built-in type.
- `options`: the type's options as one zod object. Authup validates every policy of
  the type against it before storing it, and the admin console builds the type's form
  from it. `invert` is added for you.
- `evaluator`: decides a policy. `requires()` names the data keys it needs; when one
  is missing the policy is pending instead of failing. A policy that cannot be decided
  answers `{ success: false, unevaluable: true }`.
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
