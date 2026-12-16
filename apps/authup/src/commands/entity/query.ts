/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityStatsQuery } from '@authup/core-http-kit';
import { createURLCodec } from '@rapiq/codec-url';
import type { CallBuildInput, IQuery } from '@rapiq/core';
import type { EntityQueryArgs, EntityStatsArgs } from './types.ts';

const codec = createURLCodec();

/**
 * The page bounds the codec transports: it drops any other number, and the
 * request would then answer the default page.
 */
function readInteger(name: string, value: string | undefined, min: 0 | 1) : string | undefined {
    if (value === undefined) {
        return undefined;
    }

    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < min) {
        throw new Error(`--${name} must be a ${min > 0 ? 'positive' : 'non-negative'} integer of at most ${Number.MAX_SAFE_INTEGER}.`);
    }

    return value;
}

/**
 * A `group` / `aggregate` parameter as the terms a caller builds: a
 * schemaless decode keeps neither, so the wire syntax is split here
 * (`bucket(createdAt,day),scope` into a call and a bare column) and the
 * server decodes it against the entity's schema.
 */
function readTerms(name: string, value: string) : (string | CallBuildInput)[] {
    const terms = value.match(/[^,()]+(\([^()]*\))?/g) ?? [];

    if (terms.join(',') !== value) {
        throw new Error(`Invalid --${name} "${value}": expected <column> or <function>(<args>), comma-separated.`);
    }

    return terms.map((term) => {
        const open = term.indexOf('(');

        if (open === -1) {
            return term;
        }

        return {
            name: term.slice(0, open),
            params: term.slice(open + 1, -1).split(',').filter((part) => part.length > 0),
        };
    });
}

/**
 * The flags are the URL parameters the server documents, so the value
 * syntax is the API query language and the codec is the same one the
 * server decodes with.
 */
export function readEntityQuery(args: EntityQueryArgs) : IQuery | undefined {
    const params = new URLSearchParams();

    const conditions = (args.filter ?? '').split('&').filter((part) => part.length > 0);

    for (const condition of conditions) {
        const index = condition.indexOf('=');

        if (index <= 0) {
            throw new Error(`Invalid --filter condition "${condition}": expected <key>=<expression>.`);
        }

        params.append(`filter[${condition.slice(0, index)}]`, condition.slice(index + 1));
    }

    if (args.sort) {
        params.set('sort', args.sort);
    }

    if (args.fields) {
        params.set('fields', args.fields);
    }

    if (args.include) {
        params.set('include', args.include);
    }

    const limit = readInteger('limit', args.limit, 1);

    if (limit !== undefined) {
        params.set('page[limit]', limit);
    }

    const offset = readInteger('offset', args.offset, 0);

    if (offset !== undefined) {
        params.set('page[offset]', offset);
    }

    if (params.size === 0) {
        return undefined;
    }

    return codec.decode(params.toString(), { coerce: false, throwOnFailure: true }) ?? undefined;
}

/**
 * The filter is decoded like a list read's; the groups and the aggregates
 * are the same URL parameters the server documents.
 */
export function readEntityStatsQuery<
    T extends Record<string, any> = Record<string, any>,
>(args: EntityStatsArgs) : EntityStatsQuery<T> {
    const query : EntityStatsQuery<T> = {};

    const filters = readEntityQuery({ filter: args.filter })?.filters;

    if (filters) {
        query.filters = filters;
    }

    if (args.group) {
        query.groups = readTerms('group', args.group) as EntityStatsQuery<T>['groups'];
    }

    if (args.aggregate) {
        query.aggregates = readTerms('aggregate', args.aggregate);
    }

    return query;
}
