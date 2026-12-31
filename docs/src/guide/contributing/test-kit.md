# Test Kit

`@authup/server-test-kit` ships shared test fakes for server-side packages and apps that build on `@authup/server-kit`. The fakes are framework-agnostic (vitest-friendly, no test-runner globals) and implement the same ports your production code uses.

## Installation

Add the package as a dev dependency.

```sh
npm install @authup/server-test-kit --save-dev
```

Peer requirements: `@authup/access`, `@authup/core-kit`, `@authup/kit`, `@authup/server-kit`.

## API token storages

`describeApiTokenRepositoryContract({ describe, it }, name, create)` is the suite an `IApiTokenRepository` of [`@authup/api-token`](/sdks/javascript/api-token/) passes.

## Entity repositories

The in-memory repository for service-level tests is `MemoryEntityRepository` of `@repoly/memory`. It implements the whole `IEntityRepository<T>` contract of `repoly`, filters, sorts and pagination included.

```ts
import { MemoryEntityRepository } from '@repoly/memory';

const repo = new MemoryEntityRepository<{ id: string; name: string }>();
const { id } = repo.seed({ name: 'foo' });
const found = await repo.findOneById(id);
```

Extend it to satisfy per-entity ports:

```ts
import type { Role } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { IRoleRepository } from './role/types';

export class FakeRoleRepository extends MemoryEntityRepository<Role> implements IRoleRepository {
    constructor() {
        super({ defaults: { realmId: null }, scopeProperties: ['realmId'] });
    }

    async getBoundPermissions() { return []; }
}
```

## `FakePermissionEvaluator`

In-memory `IPermissionEvaluator` that records every call and lets you script behavior.

**Type**
```ts
import type { IPermissionEvaluator, PermissionEvaluationContext } from '@authup/access';

export type EvaluatorMethodName = 'evaluate' | 'evaluateOneOf' | 'preEvaluate' | 'preEvaluateOneOf';
export type EvaluatorCall = { method: EvaluatorMethodName; ctx: PermissionEvaluationContext };
export type EvaluatorBehavior = (call: EvaluatorCall) => void | Promise<void>;

export class FakePermissionEvaluator implements IPermissionEvaluator {
    evaluateCalls: PermissionEvaluationContext[];
    evaluateOneOfCalls: PermissionEvaluationContext[];
    preEvaluateCalls: PermissionEvaluationContext[];
    preEvaluateOneOfCalls: PermissionEvaluationContext[];

    constructor(behavior?: EvaluatorBehavior);
    setBehavior(behavior: EvaluatorBehavior): void;
    denyAll(error?: Error): void;
    deny(method: EvaluatorMethodName, error?: Error): void;
}
```

**Example**
```ts
import { FakePermissionEvaluator } from '@authup/server-test-kit';

const evaluator = new FakePermissionEvaluator();
await service.create(data, { permissionEvaluator: evaluator });

expect(evaluator.preEvaluateCalls).toEqual([{ name: 'role.create' }]);
```

Scope a denial to a single evaluator method:

```ts
const evaluator = new FakePermissionEvaluator();
evaluator.deny('evaluate'); // preEvaluate still passes
```

## Actor factories

Pre-built `FakeActorContext` instances for the common test scenarios.

**Type**
```ts
import type { ActorContext } from '@authup/server-kit';
import { FakePermissionEvaluator } from '@authup/server-test-kit';

export type FakeActorContext = ActorContext & {
    permissionEvaluator: FakePermissionEvaluator;
};

declare function createAllowAllActor(): FakeActorContext;
declare function createDenyAllActor(): FakeActorContext;
declare function createMasterRealmActor(realmId?: string): FakeActorContext;
declare function createNonMasterRealmActor(realmId?: string): FakeActorContext;
```

| Factory | Permission behavior | Identity |
|---|---|---|
| `createAllowAllActor()` | Every call resolves | None |
| `createDenyAllActor()` | Every call throws `PermissionError.denied('test')` | None |
| `createMasterRealmActor(realmId?)` | Every call resolves | User in the master realm |
| `createNonMasterRealmActor(realmId?)` | Every call resolves | User in a `test-realm` |

**Example**
```ts
import {
    createAllowAllActor,
    createMasterRealmActor,
} from '@authup/server-test-kit';

await service.create(data, createAllowAllActor());
await service.create(data, createMasterRealmActor());
```
