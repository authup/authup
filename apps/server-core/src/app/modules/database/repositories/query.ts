/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import type { TypeormGroupedOutput } from '@rapiq/adapter-typeorm';
import { TypeormAdapter } from '@rapiq/adapter-typeorm';
import type { ApplyQueryOutput, TypeormQueryOptions } from '@repoly/typeorm';
import { applyQuery as applyTypeormQuery, boundQueryPagination } from '@repoly/typeorm';
import type { EntityTarget, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { schemaRegistry } from '../../../../core/index.ts';
import { ATTRIBUTE_KEY_RESOLVERS } from './attribute/store.ts';
import { SCHEMA_ENTITY_TARGETS } from './schema-validation.ts';

/**
 * Ids in a text column, stored in lower case: compared as they are, so that
 * postgres can use their index (a folded comparison reads the whole table).
 * Every read of the entity compares alike, the grouped ones included.
 */
const CASE_SENSITIVE_PATHS : Record<string, string[] | undefined> = { [EntityType.EVENT]: ['refId', 'references.refId'] };

/**
 * The schema of an entity, its relations resolved through the registry: the
 * attribute stores serve their keys on the entities of their schemas
 * wherever a query reaches them (`include=user`).
 */
export function buildQueryOptions(target: EntityTarget<ObjectLiteral> | undefined) : TypeormQueryOptions {
    const entry = Object.entries(SCHEMA_ENTITY_TARGETS).find(([, value]) => value === target);

    if (!entry) {
        return {};
    }

    return {
        schema: entry[0],
        registry: schemaRegistry,
        keyResolvers: ATTRIBUTE_KEY_RESOLVERS,
        caseSensitive: CASE_SENSITIVE_PATHS[entry[0]],
    };
}

function readRootTarget(queryBuilder: SelectQueryBuilder<any>) : EntityTarget<ObjectLiteral> | undefined {
    const { mainAlias } = queryBuilder.expressionMap;

    return mainAlias && mainAlias.hasMetadata ?
        mainAlias.metadata.target as EntityTarget<ObjectLiteral> :
        undefined;
}

/**
 * Apply a decoded query to the builder of a repository that is not built on
 * repoly, by the schema of its root entity. Fetch the rows with `fetchMany` or
 * `fetchOne` and hand them the `complete` this returns: any other fetch ships
 * the value a field condition denies, which is why `getManyAndCount` is
 * refused by lint in this directory (#3329).
 */
export function applyQuery(
    queryBuilder: SelectQueryBuilder<any>,
    query?: IQuery,
) : ApplyQueryOutput {
    return applyTypeormQuery(queryBuilder, query, buildQueryOptions(readRootTarget(queryBuilder)));
}

/**
 * `applyQuery` for a read that answers a page: a query built in code is kept
 * within the `maxLimit` of the schema as well. A read that has to reach every
 * matching row (a bulk revoke) stays with `applyQuery`.
 */
export function applyPageQuery(
    queryBuilder: SelectQueryBuilder<any>,
    query: IQuery,
) : ApplyQueryOutput {
    const options = buildQueryOptions(readRootTarget(queryBuilder));

    return applyTypeormQuery(queryBuilder, boundQueryPagination(query, options), options);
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
    const { caseSensitive, ...options } = buildQueryOptions(readRootTarget(queryBuilder));
    const adapter = new TypeormAdapter({ queryBuilder, ...options });

    return adapter.executeGrouped(query, { caseSensitive });
}
