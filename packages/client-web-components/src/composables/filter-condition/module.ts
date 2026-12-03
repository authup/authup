/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildEntitySearchCondition } from '../../components/utility/entity/collection/utils/search.ts';
import type { ObjectLiteral } from '@authup/kit';
import type { FiltersBuildInput, ICondition } from '@rapiq/core';
import {
    Filter,
    and,
    contains,
    defineFilters,
    eq,
    gte,
    lte,
} from '@rapiq/core';
import { decodeFilterWireValue } from '@rapiq/parser-simple';
import { fromDateInput } from '@vuecs/forms';

/** The "Search in" fields of every entity whose default search covers both. */
export const FILTER_NAME_SEARCH_FIELDS = ['name', 'displayName'] as const;

/**
 * The condition a rail search contributes. No field means the collection's
 * default search (name, the entity's extra fields and the built-in names
 * whose catalog label `names` matches); a field means a substring match on
 * that field alone. A field the page does not offer, from a hand-edited or
 * stale link, reads as no field: sent, the server would refuse the request.
 */
export function buildFilterSearchCondition(input: {
    type: string,
    text: string,
    field: string,
    fields: readonly string[],
    names?: (type: string, text: string) => string[],
}) : ICondition | undefined {
    if (!input.text) {
        return undefined;
    }

    if (!input.fields.includes(input.field)) {
        const names = input.names ? input.names(input.type, input.text) : [];

        return buildEntitySearchCondition(input.type, input.text, names);
    }

    return contains(input.field, input.text);
}

/**
 * The bounds of a calendar-day range in the browser's timezone. A cleared
 * or invalid side adds no bound.
 */
export function buildFilterDateConditions(field: string, from: string, to: string) : ICondition[] {
    const conditions : ICondition[] = [];

    const start = fromDateInput(from || undefined, 'start');

    if (start) {
        conditions.push(gte(field, start));
    }

    const end = fromDateInput(to || undefined, 'end');

    if (end) {
        conditions.push(lte(field, end));
    }

    return conditions;
}

/** `'true'` / `'false'` from the route as an equality, anything else as none. */
export function buildFilterBooleanCondition(field: string, value: string) : ICondition | undefined {
    if (value === 'true') {
        return eq(field, true);
    }

    if (value === 'false') {
        return eq(field, false);
    }

    return undefined;
}

/**
 * A value from the route in rapiq's simple filter syntax, the one
 * `filter[<field>]=` takes on the API: `a` is an equality, `a,b` any of
 * them, `!a` / `!a,b` their negation. `''` and a value that decodes to
 * nothing are no condition.
 */
export function buildFilterValueCondition(field: string, value: string) : ICondition | undefined {
    if (!value) {
        return undefined;
    }

    const result = decodeFilterWireValue(value);

    if (!result.success) {
        return undefined;
    }

    return new Filter(result.condition.operator, field, result.condition.value);
}

/** The values a multi-select filter shows as selected: a plain list only. */
export function readFilterValues(value: string) : string[] {
    if (!value) {
        return [];
    }

    const result = decodeFilterWireValue(value);

    if (!result.success) {
        return [];
    }

    const { operator, value: decoded } = result.condition;

    if (operator === 'eq') {
        return [String(decoded)];
    }

    if (operator === 'in' && Array.isArray(decoded)) {
        return decoded.map((item) => String(item));
    }

    return [];
}

/** A multi-select filter's selection as its route value, none as `''`. */
export function writeFilterValues(values: readonly string[]) : string {
    return values.join(',');
}

/** The owner filter's value for a definition no client owns. */
export const FILTER_OWNER_NONE = 'none';

/** The owning client from the route, {@link FILTER_OWNER_NONE} as no owner. */
export function buildFilterOwnerCondition(value: string) : ICondition | undefined {
    if (!value) {
        return undefined;
    }

    return eq('clientId', value === FILTER_OWNER_NONE ? null : value);
}

/** The realm filter's values: global definitions, or the managed realm's own. */
export const FILTER_REALM_GLOBAL = 'global';
export const FILTER_REALM_CURRENT = 'current';

export function buildFilterRealmCondition(value: string, realmId: string | null) : ICondition | undefined {
    if (value === FILTER_REALM_GLOBAL) {
        return eq('realmId', null);
    }

    if (value === FILTER_REALM_CURRENT) {
        return eq('realmId', realmId);
    }

    return undefined;
}

export function compactConditions(conditions: (ICondition | undefined)[]) : ICondition[] {
    return conditions.filter((condition): condition is ICondition => !!condition);
}

/**
 * A page's own filters (realm, folder scope) AND the rail's conditions. The
 * page's part stays an object while the rail adds nothing, so an unfiltered
 * page sends exactly the query it sent before the rail existed. An empty
 * part is left out rather than sent as an empty `and()`, which the server
 * refuses: nothing at all is `undefined`, one condition alone is itself.
 */
export function composeFilters(
    base: FiltersBuildInput<ObjectLiteral> | undefined,
    conditions: (ICondition | undefined)[],
) : FiltersBuildInput<ObjectLiteral> | ICondition | undefined {
    const list = compactConditions(conditions);
    const hasBase = !!base && Object.values(base).some((value) => typeof value !== 'undefined');

    if (list.length === 0) {
        return hasBase ? base : undefined;
    }

    if (!hasBase) {
        return list.length === 1 ? list[0] : and(...list);
    }

    return and(defineFilters(base), ...list);
}
