/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IQuery } from '@rapiq/core';
import { Query } from '@rapiq/core';
import type { TypeormAdapterOptions, TypeormGroupedOutput } from '@rapiq/adapter-typeorm';
import { TypeormAdapter } from '@rapiq/adapter-typeorm';
import type { EntityTarget, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { EntityRepositoryPaginationMeta } from '@authup/server-kit';
import { schemaRegistry } from '../../../../core/index.ts';
import { ATTRIBUTE_KEY_RESOLVERS } from './attribute/store.ts';
import { SCHEMA_ENTITY_TARGETS } from './schema-validation.ts';

/**
 * Apply a decoded rapiq query (IR) to the given TypeORM query builder.
 * Schema allow-lists, defaults and pagination bounds were already
 * applied at decode time (`decodeQuery` in core/query) — this helper
 * only executes the IR. Returns the applied pagination for the
 * response meta block.
 *
 * Joins triggered by the parsed relations replicate the DISTINCT-id
 * pattern: when the builder already groups by the root id, every join
 * contributes its own `GROUP BY <alias>.id`.
 *
 * Field visibility conditions (`IField.condition`, attached by a
 * schema `fields.validateMany` gate) cannot go into the statement: a
 * TypeORM selection must stay a bare column for entity hydration.
 * The adapter projects the gated column unconditionally, with every
 * column its condition reads, and the columns a schema requires
 * (`fields.required`: what the per-row realm gate reads) whatever the
 * `fields=` projection; the rows leave through `fetchMany` /
 * `fetchOne`, whose `complete()` runs the redaction.
 */
let schemaNames : Map<EntityTarget<ObjectLiteral>, string> | undefined;

/**
 * The schema of the builder's root entity, its relations resolved through
 * the registry: the attribute stores serve their keys on the entities of
 * their schemas wherever a query reaches them (`include=user`).
 */
function buildAdapterOptions(queryBuilder: SelectQueryBuilder<any>) : Pick<TypeormAdapterOptions, 'schema' | 'registry' | 'keyResolvers'> {
    if (!schemaNames) {
        schemaNames = new Map(Object.entries(SCHEMA_ENTITY_TARGETS).map(([name, target]) => [target, name]));
    }

    const { mainAlias } = queryBuilder.expressionMap;
    const schema = mainAlias && mainAlias.hasMetadata ?
        schemaNames.get(mainAlias.metadata.target as EntityTarget<ObjectLiteral>) :
        undefined;

    if (!schema) {
        return {};
    }

    return {
        schema,
        registry: schemaRegistry,
        keyResolvers: ATTRIBUTE_KEY_RESOLVERS,
    };
}

export type ApplyQueryOutput = {
    pagination: EntityRepositoryPaginationMeta,
    /**
     * Finishes fetched rows in place: loads the resolver-served keys the
     * query requested, redacts what a field condition denies and removes
     * the columns selected for the server alone. `fetchMany` /
     * `fetchOne` call it.
     */
    complete: (entities: ObjectLiteral[]) => Promise<void>,
};

export function applyQuery(
    queryBuilder: SelectQueryBuilder<any>,
    query?: IQuery,
) : ApplyQueryOutput {
    const adapter = new TypeormAdapter({
        queryBuilder,
        ...buildAdapterOptions(queryBuilder),
        relations: {
            onJoin: (_path, alias, qb) => {
                if (qb.expressionMap.groupBys.length > 0) {
                    qb.addGroupBy(`${alias}.id`);
                }
            },
        },
    });

    const { pagination, complete } = adapter.execute(query ?? new Query({}));

    return { pagination, complete };
}

/**
 * Apply a decoded grouped query (groups and/or aggregates) to the given
 * query builder. Run `getRawMany()` afterwards and hand the rows to the
 * returned `normalize`. No join hook: the adapter never hydrates a
 * relation on a grouped query, and renders a to-many filter as a
 * correlated EXISTS, so no join row reaches the grouping.
 */
export function applyGroupedQuery(
    queryBuilder: SelectQueryBuilder<any>,
    query: IQuery,
) : TypeormGroupedOutput {
    const adapter = new TypeormAdapter({ queryBuilder, ...buildAdapterOptions(queryBuilder) });

    return adapter.executeGrouped(query);
}

/**
 * Execute a builder that `applyQuery` prepared and hand back the rows
 * with the field visibility conditions enforced, plus the total the
 * response meta needs. This is the ONE way a collection leaves the
 * repository layer: the SQL path projects a gated column
 * unconditionally, so a fetch that bypasses `complete()` ships the
 * value, which is why `getManyAndCount` is refused by lint under every
 * repositories directory except this file (#3329). The callers add
 * their own constraints between `applyQuery` and this fetch, which is
 * why it is not `TypeormAdapter.findManyAndCount`. Post-processing that
 * adds to the rows (the attribute store extension) runs on what this
 * returns.
 */
export async function fetchMany<T extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<T>,
    complete: ApplyQueryOutput['complete'],
) : Promise<{ data: T[], total: number }> {
    const [entities, total] = await queryBuilder.getManyAndCount();

    await complete(entities);

    return { data: entities, total };
}

/**
 * The record read of a decoded query, with the same field visibility
 * conditions as {@link fetchMany}.
 */
export async function fetchOne<T extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<T>,
    complete: ApplyQueryOutput['complete'],
) : Promise<T | null> {
    const entity = await queryBuilder.getOne();

    if (!entity) {
        return null;
    }

    await complete([entity]);

    return entity;
}
