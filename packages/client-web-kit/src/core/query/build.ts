/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    FieldsBuildInput,
    FiltersBuildInput,
    ICondition,
    IQuery,
    ObjectLiteral,
    QueryBuildInput,
    RelationsBuildInput,
    SortsBuildInput,
} from '@rapiq/core';
import {
    defineQuery,
    isFilter,
    isFilters,
    isQuery,
} from '@rapiq/core';

/**
 * Depth-bounded rapiq build inputs for component props. The library
 * default (depth 5) explodes TypeScript's inferred-type serialization for
 * self-recursive entities (e.g. Policy.children), and at depth 3 the key
 * union of an entity reaching `realm` through several relations
 * (`client.user.realm`) passes the compiler's union limit (TS2590). UI
 * queries never address more than two relation segments.
 */
export type QueryFiltersInput<
    T extends ObjectLiteral = ObjectLiteral,
> = FiltersBuildInput<T, 2>;

export type QueryFieldsInput<
    T extends ObjectLiteral = ObjectLiteral,
> = FieldsBuildInput<T, 2>;

export type QueryRelationsInput<
    T extends ObjectLiteral = ObjectLiteral,
> = RelationsBuildInput<T, 2>;

export type QuerySortInput<
    T extends ObjectLiteral = ObjectLiteral,
> = SortsBuildInput<T, 2>;

/**
 * Typed authoring input for component props and manager contexts:
 * rapiq's QueryBuildInput (each parameter also accepts an
 * already-built AST fragment, so condition helpers like or()/eq()
 * assign without casts) at the depth bound above. Desugared into the
 * IR via defineQuery at the consuming boundary.
 */
export type QueryInput<
    T extends ObjectLiteral = ObjectLiteral,
> = QueryBuildInput<T, 2>;

/**
 * Accepted query shape wherever the kit takes a query from the outside:
 * typed build input or the assembled rapiq IR.
 */
export type EntityListQueryInput<
    T extends ObjectLiteral = ObjectLiteral,
> = QueryInput<T> | IQuery;

/**
 * A condition is either a leaf filter or a compound filters node —
 * rapiq ships guards for both, but none for the union (and isFilters
 * narrows within ICondition rather than from unknown).
 */
export function isCondition(input: unknown) : input is ICondition {
    return isFilter(input) || isFilters(input as ICondition);
}

/**
 * Normalize accepted query input to the IR: an assembled query passes
 * through untouched, typed build input is desugared via defineQuery.
 */
export function normalizeQueryInput<T extends ObjectLiteral>(
    input?: EntityListQueryInput<T>,
) : IQuery {
    if (isQuery(input)) {
        return input;
    }

    return defineQuery(input as Parameters<typeof defineQuery>[0]);
}
