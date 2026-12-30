/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, evaluateRecord, evaluateRecordOneOf } from '@authup/access';
import { EntityNotFoundError } from '@authup/errors';
import type { ActorContext, JunctionOwnerRealmColumn } from '@authup/server-kit';
import { JunctionEntityService } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult, IEntityRepository } from 'repoly';
import { buildColumnConditions } from '../conditions.ts';
import { loadJunctionOwners, readJunctionOwner } from './module.ts';
import { readJunctionCollection } from './read.ts';
import type { JunctionOwners, JunctionRow, JunctionServiceOptions } from './types.ts';

/**
 * The read and delete of a junction, which differ between the junctions only
 * in their options. Writes stay with each service.
 */
export abstract class JunctionService<
    T extends JunctionRow,
    R extends IEntityRepository<T> = IEntityRepository<T>,
> extends JunctionEntityService {
    protected readonly ownerRealm: JunctionOwnerRealmColumn;

    protected readonly options: JunctionServiceOptions<T, R>;

    protected readonly repository: R;

    constructor(options: JunctionServiceOptions<T, R>) {
        super();
        this.options = options;
        this.ownerRealm = { key: options.ownerRealmKey };
        this.repository = options.repository;
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<T>> {
        return readJunctionCollection<T>(query, actor, {
            names: this.options.readPermissionNames,
            schema: this.options.schema,
            repository: this.repository,
            ownerRealmKey: this.options.ownerRealmKey,
            definition: this.options.definition,
            realm: (row) => this.junctionResourceRealm(row),
            attributes: (row) => this.junctionAttributes(row),
        });
    }

    async getOne(id: string, actor: ActorContext): Promise<T> {
        const name = this.options.readPermissionNames;

        await actor.permissionEvaluator.preEvaluateOneOf({ name });

        const entity = await this.findOneOrFail(id);

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name,
            realm: this.junctionResourceRealm(entity),
            client: this.junctionOwner(entity, await this.loadJunctionOwners(entity)),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(entity) },
        });

        return entity;
    }

    async delete(id: string, actor: ActorContext): Promise<T> {
        const name = this.options.deletePermissionName;

        await actor.permissionEvaluator.preEvaluate({ name });

        const entity = await this.findOneOrFail(id);

        // The owner realm gates cross-realm writes.
        await evaluateRecord(actor.permissionEvaluator, {
            name,
            realm: this.junctionResourceRealm(entity),
            client: this.junctionOwner(entity, await this.loadJunctionOwners(entity)),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(entity) },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    protected async findOneOrFail(id: string): Promise<T> {
        const entity = await this.repository.findOneBy(buildColumnConditions({ id }));

        if (!entity) {
            throw new EntityNotFoundError();
        }

        return entity;
    }

    /**
     * The `client` of a record check. It stays undefined, never null, for a
     * junction without a definition: null is matched as an unowned definition.
     */
    protected junctionOwner(row: Record<string, any>, owners?: JunctionOwners): string | null | undefined {
        const { definition } = this.options;

        return definition ? readJunctionOwner(row, definition, owners) : undefined;
    }

    protected async loadJunctionOwners(row: Record<string, any>): Promise<JunctionOwners | undefined> {
        const { definition } = this.options;

        return definition ? loadJunctionOwners([row], definition) : undefined;
    }
}
