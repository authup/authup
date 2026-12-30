/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { extractErrorContext } from '@authup/client-web-kit';
import { buildQueryString } from '@authup/core-http-kit';
import {
    and,
    defineFilters,
    defineGroups,
    gte,
} from '@rapiq/core';
import type { Ref } from 'vue';
import { ref, toValue, watch } from 'vue';
import type {
    EntityStats,
    EntityStatsLoadQuery,
    EntityStatsOptions,
    EntityStatsResponseLike,
    EntityStatsWindow,
    EntityStatsWindowEntry,
    StatsWindowCoverage,
} from './types.ts';

/**
 * The windows the dashboard offers: hours for a day, days for the rest.
 */
export const ENTITY_STATS_WINDOWS : Record<EntityStatsWindow, EntityStatsWindowEntry> = {
    '24h': { days: 1, unit: 'hour' },
    '7d': { days: 7, unit: 'day' },
    '30d': { days: 30, unit: 'day' },
    '90d': { days: 90, unit: 'day' },
};

/**
 * The window's lower bound, snapped onto the start of its first bucket
 * with the current one counted: 24 hour buckets for a day, `days` day
 * buckets otherwise. Snapped, so the same window within one bucket asks
 * the same query and the server's cache answers it.
 */
export function buildStatsWindowStart(entry: EntityStatsWindowEntry, now: Date): string {
    const date = new Date(now);

    if (entry.unit === 'hour') {
        date.setUTCHours(date.getUTCHours() - ((entry.days * 24) - 1), 0, 0, 0);
    } else {
        date.setUTCDate(date.getUTCDate() - (entry.days - 1));
        date.setUTCHours(0, 0, 0, 0);
    }

    if (entry.unit === 'month') {
        date.setUTCDate(1);
    }

    return date.toISOString();
}

/**
 * Whether a window is answered in full: an hour window by the raw rows
 * alone, a day window by the raw rows or the rollups.
 */
export function isStatsWindowCovered(entry: EntityStatsWindowEntry, coverage: StatsWindowCoverage, now: Date): boolean {
    if (coverage.retentionDays <= 0 || entry.days <= coverage.retentionDays) {
        return true;
    }

    if (entry.unit === 'hour' || !coverage.aggregateFrom) {
        return false;
    }

    return coverage.aggregateFrom <= buildStatsWindowStart(entry, now).slice(0, 10);
}

/**
 * One statistics read, reloaded when its filters or its window change.
 *
 * A reply that lands after a newer request is dropped, and a scope change
 * clears the previous answer before it loads, so a failure never shows one
 * scope's counts under another's label; a reload of the SAME scope that
 * fails keeps what it had. A 403 clears the answer and raises `forbidden`
 * without calling `onError`, and the next answered read lowers it again.
 */
export function useEntityStats<R extends EntityStatsResponseLike = EntityStatsResponseLike>(
    options: EntityStatsOptions<R>,
): EntityStats<R> {
    const response = ref<R | null>(null) as Ref<R | null>;
    const busy = ref(false);
    const forbidden = ref(false);
    let generation = 0;
    // the scope the held answer belongs to, and the one last requested
    let answered : string | undefined;
    let requested : string | undefined;

    const buildQuery = () : EntityStatsLoadQuery => {
        const window = toValue(options.window);
        const filters = toValue(options.filters);
        // a record without a defined value encodes as an empty compound, which rapiq refuses
        const hasFilters = Object.values(filters ?? {}).some((value) => value !== undefined);
        const start = gte('createdAt', buildStatsWindowStart(window, new Date()));

        return {
            filters: hasFilters ?
                and(defineFilters(filters!), start) :
                start,
            groups: defineGroups([
                { name: 'bucket', params: ['createdAt', window.unit] },
                ...(options.groups ?? []),
            ]),
            aggregates: ['count'],
        };
    };

    // the encoded query, snapped lower bound included, is the scope
    const buildScope = () => buildQueryString(buildQuery());

    const load = async () => {
        generation += 1;

        const current = generation;
        const query = buildQuery();
        const scope = buildQueryString(query);

        requested = scope;
        busy.value = true;

        try {
            const next = await options.load(query);

            if (current === generation) {
                response.value = next;
                answered = scope;
                forbidden.value = false;
            }
        } catch (e) {
            if (current !== generation) {
                return;
            }

            // an answer of another scope must not stay up under the new one
            if (answered !== scope) {
                response.value = null;
                answered = undefined;
            }

            if (extractErrorContext(e).status === 403) {
                forbidden.value = true;

                return;
            }

            if (options.onError) {
                options.onError(e);
            }
        } finally {
            if (current === generation) {
                busy.value = false;
            }
        }
    };

    // Reloads follow the ENCODED scope, not object identity: a page that
    // recomputes an equal filter must not refetch. While a scope changes the
    // previous answer stays up (a caller dims it on `busy`) instead of the
    // control collapsing, and a failed read of the new scope drops it.
    watch(
        [buildScope, () => toValue(options.paused) === true],
        ([scope, paused]) => {
            if (paused || scope === requested) {
                return undefined;
            }

            return load();
        },
        { immediate: true },
    );

    return {
        response,
        busy,
        forbidden,
        load,
    };
}
