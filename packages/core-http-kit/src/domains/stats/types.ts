/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { QueryBuildInput, SchemaDescription } from '@rapiq/core';
import type { APIRequestOptions } from '../types-base.ts';
import type { SchemaResponseMeta } from '../workflows/schema/types.ts';

export type StatsBucketUnit = 'hour' | 'day' | 'month';

/**
 * A statistics read in rapiq's own vocabulary: the rows to count
 * (`filters`), the grouping (`groups`, at least one) and the measures
 * (`aggregates`, `count` only). Counts over time put a
 * `bucket(<dateColumn>, <unit>)` first and bound the date column from below
 * in `filters`; without a bucket the read counts the rows as they are now.
 */
export type EntityStatsQuery<T extends ObjectLiteral = ObjectLiteral> = Pick<
    QueryBuildInput<T>,
'filters' | 'groups' | 'aggregates'
>;

/**
 * One grouped row, keyed by column: the bucket start under the date column
 * (absent without a bucket), the values of the other groups, and the count.
 */
export type EntityStatsRow<G extends Record<string, any> = Record<string, unknown>> = G & {
    /**
     * The bucket start, an ISO instant in UTC. Absent without a bucket.
     */
    createdAt?: string,
    count: number,
};

export type EntityStatsMeta = {
    /**
     * The window start: the lower bound, snapped onto a bucket start.
     * Absent without a bucket, like `to` and `bucket`.
     */
    from?: string,
    /**
     * The window end: the upper bound, else the instant of the read.
     */
    to?: string,
    bucket?: StatsBucketUnit,
    /**
     * Rows the filter admits without its top-level window conditions;
     * without a bucket, the sum of the rows.
     */
    total: number,
    /**
     * The vocabulary this read decodes.
     */
    schema: SchemaDescription,
};

/**
 * Deliberately not the entity envelope: a row is not an entity. Absent
 * buckets hold no rows; a consumer zero-fills between `from` and `to`.
 */
export type EntityStatsResponse<
    G extends Record<string, any> = Record<string, unknown>,
    M extends Record<string, any> = Record<string, unknown>,
> = {
    data: EntityStatsRow<G>[],
    meta: EntityStatsMeta & M,
};

/**
 * The entity's queryable vocabulary; `meta` is the bulk read's
 * (`version`, the registry `hash`, `recordParameters`).
 */
export type EntitySchemaResponse = {
    data: SchemaDescription,
    meta: SchemaResponseMeta,
};

/**
 * The statistics facet of an entity API (`GET /<entity>/@stats`).
 */
export interface IEntityStatsAPI<
    T extends ObjectLiteral,
    G extends Record<string, any> = Record<string, unknown>,
    M extends Record<string, any> = Record<string, unknown>,
> {
    getStats(query?: EntityStatsQuery<T>, options?: APIRequestOptions): Promise<EntityStatsResponse<G, M>>;
}

/**
 * The schema facet of an entity API (`GET /<entity>/@schema`).
 */
export interface IEntitySchemaAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse>;
}
