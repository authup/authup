# Core Types

`@authup/server-kit` exports a small set of shared server-side primitives under its top-level entry. These are the contracts every server-side app built on Authup consumes. They live in `packages/server-kit/src/core/`.

## Entity repositories

The repository contract is `IEntityRepository` of [`repoly`](https://github.com/tada5hi/repoly), which `@authup/server-kit` does not re-export. `@repoly/typeorm` implements it over TypeORM and `@repoly/memory` in memory, for tests. Per-entity contracts (e.g. `IRoleRepository`, `IUserRepository`) extend it with their own additions.

```ts
import type { Role } from '@authup/core-kit';
import type { Grant } from '@authup/access';
import type { IEntityRepository } from 'repoly';

export interface IRoleRepository extends IEntityRepository<Role> {
    getBoundPermissions(entity: string | Role): Promise<Grant[]>;
}
```

## `ActorContext`

The actor context an entity service receives instead of a raw HTTP request. It carries the caller's permission evaluator and (optional) identity, decoupling business logic from transport.

**Type**
```ts
import type { IPermissionEvaluator, Grant } from '@authup/access';
import type { Identity } from '@authup/core-kit';

export interface INarrowablePermissionEvaluator extends IPermissionEvaluator {
    narrowGrants(grants: Grant[]): IPermissionEvaluator;
}

export type ActorContext = {
    permissionEvaluator: INarrowablePermissionEvaluator;
    identity?: Identity;
    grants?: () => Promise<Grant[]>;
};
```

- `permissionEvaluator`: evaluates permissions (`evaluate`, `preEvaluate`, `evaluateOneOf`, `preEvaluateOneOf`). `narrowGrants` returns an evaluator over only those of the caller's own grants that the given list names.
- `grants`: the caller's own grants, as its request resolved them.
- `identity`: the actor's identity (`user`, `client`), present on authenticated requests.

**Example**
```ts
import type { ActorContext } from '@authup/server-kit';

async function getOne(idOrName: string, actor: ActorContext) {
    await actor.permissionEvaluator.preEvaluate({ name: 'role.read' });
    // ...
}
```

## `AbstractEntityService`

Base class for entity services. Provides two protected helpers used by realm-aware services.

**Type**
```ts
export abstract class AbstractEntityService {
    protected isActorMasterRealmMember(actor: ActorContext): boolean;
    protected getActorRealmId(actor: ActorContext): string | undefined;
}
```

- `isActorMasterRealmMember(actor)`: `true` when the actor's identity belongs to the master realm.
- `getActorRealmId(actor)`: extracts the actor's realm id, checking both `data.realmId` and `data.realm.id`.

**Example**
```ts
import { AbstractEntityService } from '@authup/server-kit';
import type { ActorContext } from '@authup/server-kit';

export class RoleService extends AbstractEntityService {
    async create(data: Record<string, any>, actor: ActorContext) {
        if (!data.realmId && actor.identity) {
            data.realmId = this.getActorRealmId(actor) || null;
        }
        // ...
    }
}
```
