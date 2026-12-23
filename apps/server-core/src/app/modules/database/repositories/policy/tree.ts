/*
 * Copyright (c) 2021-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AnyPolicy } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import type {
    DataSource,
    EntityManager,
    FindTreeOptions,
    SelectQueryBuilder,
} from 'typeorm';
import {
    EntityNotFoundError,
    FindOptionsUtils,
    InstanceChecker,
    TreeRepository,
    TreeRepositoryUtils,
} from 'typeorm';
import { PolicyEntity } from '../../../../../adapters/database/domains/index.ts';
import { hydrateAttributeStore } from '@repoly/typeorm';
import { POLICY_ATTRIBUTE_STORE } from '../attribute/store.ts';

/**
 * The descendants query carries no ORDER BY, so the database decides the
 * order of a composite's children per read. Evaluation does not depend on it,
 * but everything serialized from a tree (the authorization catalog, the
 * introspected grants) would differ between two reads of the same data.
 */
function sortChildren(policy: Policy): void {
    if (!Array.isArray(policy.children)) {
        return;
    }

    policy.children.sort((a, b) => {
        if (a.name !== b.name) {
            return a.name < b.name ? -1 : 1;
        }

        if (a.id === b.id) {
            return 0;
        }

        return a.id < b.id ? -1 : 1;
    });

    for (const child of policy.children) {
        sortChildren(child);
    }
}

function flattenTree(entities: Policy[], output: Policy[] = []): Policy[] {
    for (const entity of entities) {
        output.push(entity);

        if (Array.isArray(entity.children)) {
            flattenTree(entity.children, output);
        }

        if (entity.parent) {
            flattenTree([entity.parent], output);
        }
    }

    return output;
}

/**
 * The policy tree reads. Every node a read returns carries its options,
 * the root included.
 *
 * @see https://github.com/typeorm/typeorm/blob/master/src/repository/TreeRepository.ts
 */
export class PolicyRepository extends TreeRepository<Policy> {
    constructor(instance: DataSource | EntityManager) {
        super(
            PolicyEntity,
            InstanceChecker.isDataSource(instance) ? instance.manager : instance,
        );
    }

    protected async hydrate(entities: Policy[]): Promise<void> {
        await hydrateAttributeStore(this.manager, POLICY_ATTRIBUTE_STORE, flattenTree(entities));
    }

    override async findRoots(options?: FindTreeOptions): Promise<Policy[]> {
        const entities = await super.findRoots(options);

        await this.hydrate(entities);

        return entities;
    }

    override async findDescendantsTree(
        entity: Policy,
        options?: FindTreeOptions,
    ): Promise<Policy> {
        const qb: SelectQueryBuilder<Policy> = this.createDescendantsQueryBuilder(
            'treeEntity',
            'treeClosure',
            entity,
        );

        FindOptionsUtils.applyOptionsToTreeQueryBuilder(qb, options);

        const entities = await qb.getRawAndEntities();
        const relationMaps = TreeRepositoryUtils.createRelationMaps(
            this.manager,
            this.metadata,
            'treeEntity',
            entities.raw,
        );

        TreeRepositoryUtils.buildChildrenEntityTree(
            this.metadata,
            entity,
            entities.entities,
            relationMaps,
            {
                depth: -1,
                ...options,
            },
        );

        // the closure includes the root as another reference than `entity`,
        // so the tree is hydrated from `entity`: a leaf bound as a root
        // carries its options too
        await this.hydrate([entity]);

        sortChildren(entity);

        return entity;
    }

    override async findAncestors(
        entity: Policy,
        options?: FindTreeOptions,
    ): Promise<Policy[]> {
        const entities = await super.findAncestors(entity, options);

        await this.hydrate(entities);

        return entities;
    }

    override async findAncestorsTree(
        entity: Policy,
        options?: FindTreeOptions,
    ): Promise<Policy> {
        const qb = this.createAncestorsQueryBuilder(
            'treeEntity',
            'treeClosure',
            entity,
        );

        FindOptionsUtils.applyOptionsToTreeQueryBuilder(qb, options);

        const entities = await qb.getRawAndEntities();
        const relationMaps = TreeRepositoryUtils.createRelationMaps(
            this.manager,
            this.metadata,
            'treeEntity',
            entities.raw,
        );

        TreeRepositoryUtils.buildParentEntityTree(
            this.metadata,
            entity,
            entities.entities,
            relationMaps,
        );

        await this.hydrate([entity]);

        return entity;
    }

    async findDescendantsTreeById(id: string): Promise<AnyPolicy | null> {
        // The root must be a fully-loaded row: findDescendantsTree() mutates
        // the passed entity (children + options) but never populates its base
        // columns: an id-only stub would yield a `type`-less tree that every
        // engine consumer fails closed on (policyEvaluatorNotFound).
        const entity = await this.findOneBy({ id });

        if (!entity) {
            return null;
        }

        try {
            return await this.findDescendantsTree(entity);
        } catch (e) {
            if (e instanceof EntityNotFoundError) {
                return null;
            }

            throw e;
        }
    }
}
