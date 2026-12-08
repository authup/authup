/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IQuery } from '@rapiq/core';
import { Query, hasFieldConditions } from '@rapiq/core';
import { applyFieldConditions } from '@rapiq/adapter-memory';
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
 * schema `fields.validateMany` gate) cannot go into the statement — a
 * TypeORM selection must stay a bare column for entity hydration.
 * The adapter projects the gated column unconditionally and
 * force-selects every column its condition reads (rapiq#830's operand
 * projection — the SQL counterpart of the plan-039 force-select
 * discipline, so a sparse replace-projection can neither over-redact
 * nor fail open on missing operands); the fetching adapter then reads
 * the rows through `fetchMany`, which is what runs the redaction.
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
     * Loads the resolver-served keys the query requested onto fetched rows;
     * `fetchMany` / `fetchOne` call it.
     */
    hydrate: (entities: ObjectLiteral[]) => Promise<void>,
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

    const { pagination, hydrate } = adapter.execute(query ?? new Query({}));

    return { pagination, hydrate };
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

// Upstream: tada5hi/rapiq#1105 (local read runner until findManyAndCount lets a caller constrain the builder after the query)
/**
 * Execute a builder that `applyQuery` prepared and hand back the rows
 * with the field visibility conditions enforced, plus the total the
 * response meta needs. This is the ONE way a collection leaves the
 * repository layer: the SQL path projects a gated column
 * unconditionally, so a fetch that bypasses the redaction ships the
 * value, which is why `getManyAndCount` is refused by lint under every
 * repositories directory except this file (#3329). Post-processing
 * that adds to the rows (the attribute store extension) runs on what
 * this returns; the redaction touches gated columns alone.
 */
export async function fetchMany<T extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<T>,
    query: IQuery | undefined,
    hydrate: ApplyQueryOutput['hydrate'],
) : Promise<{ data: T[], total: number }> {
    const [entities, total] = await queryBuilder.getManyAndCount();

    await hydrate(entities);

    return {
        data: redactFieldConditions(query, entities),
        total,
    };
}

/**
 * The record read of a decoded query, with the same field visibility
 * conditions as {@link fetchMany}.
 */
export async function fetchOne<T extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<T>,
    query: IQuery | undefined,
    hydrate: ApplyQueryOutput['hydrate'],
) : Promise<T | null> {
    const entity = await queryBuilder.getOne();

    if (!entity) {
        return null;
    }

    await hydrate([entity]);

    const [redacted] = redactFieldConditions(query, [entity]);

    return redacted ?? null;
}

/**
 * Enforce the field visibility conditions of a decoded query on
 * already-fetched rows: a gated column is dropped from every row that
 * fails its condition; no row is ever removed. Condition-less queries
 * pass through untouched. Module-private on purpose: `fetchMany` and
 * `fetchOne` are the only exported fetches, so an adapter cannot obtain rows without passing
 * through here.
 */
function redactFieldConditions<T>(query: IQuery | undefined, data: T[]) : T[] {
    if (!query || !hasFieldConditions(query.fields)) {
        return data;
    }

    return applyFieldConditions(query.fields, data);
}
