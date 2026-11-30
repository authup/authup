/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { ComputedRef, WatchSource } from 'vue';
import { computed, watch } from 'vue';
import type { ReloadableCollection } from './path-scope.ts';
import { reloadCollection } from './path-scope.ts';
import type { RouteQueryPatch } from './route-query.ts';
import { writeRouteQuery } from './route-query.ts';
import type { LocationQuery } from 'vue-router';
import { useRoute, useRouter } from 'vue-router';

export type FilterQuery<K extends string> = {
    /** The current value of every key, `''` when the route carries none. */
    values: ComputedRef<Record<K, string>>,
    /** Write several keys in one navigation; `''` removes a key. */
    set: (patch: Partial<Record<K, string>>) => void,
    /** Remove every key, plus the `extra` keys the page owns elsewhere. */
    reset: () => void,
    /** True when any key, `extra` included, is set. */
    active: ComputedRef<boolean>,
    /** One string per filter state, to watch for a reload. */
    fingerprint: ComputedRef<string>
};

/**
 * Reload a collection whenever its base query's filters change. The
 * collection reads its `query` prop per load but does not watch it, so the
 * page asks. POST flush: the prop is only updated once the page re-rendered,
 * and a pre-flush reload would compose the query held before the change.
 * `skip` holds the reload while a filter is still resolving.
 */
export function watchFilterReload<T extends ObjectLiteral>(
    source: WatchSource<unknown>,
    collection: () => ReloadableCollection<T> | null,
    skip?: () => boolean,
) : void {
    watch(source, () => {
        if (skip && skip()) {
            return;
        }

        reloadCollection(collection);
    }, { flush: 'post' });
}

export function readFilterQueryValue(value: LocationQuery[string] | undefined) : string {
    return typeof value === 'string' ? value : '';
}

/**
 * A collection page's filters, kept in the route query so a filtered view
 * survives a reload and can be shared as a link.
 *
 * Writes go through {@link writeRouteQuery}, so they cannot drop each
 * other's keys. `extra` names keys another
 * composable writes (the folder scope's `path`): reset clears them too and
 * they count towards `active`, but this composable never reads them.
 */
export function useFilterQuery<K extends string>(
    keys: readonly K[],
    extra: readonly string[] = [],
) : FilterQuery<K> {
    const route = useRoute();
    const router = useRouter();

    const write = (patch: RouteQueryPatch) => writeRouteQuery(router, patch);

    const values = computed(() => {
        const output = {} as Record<K, string>;

        for (const key of keys) {
            output[key] = readFilterQueryValue(route.query[key]);
        }

        return output;
    });

    const set = (patch: Partial<Record<K, string>>) => write(patch);

    const reset = () => {
        const patch : Record<string, string | undefined> = {};

        for (const key of [...keys, ...extra]) {
            patch[key] = '';
        }

        write(patch);
    };

    const active = computed(() => [...keys, ...extra]
        .some((key) => readFilterQueryValue(route.query[key]) !== ''));

    const fingerprint = computed(() => keys
        .map((key) => `${key}=${values.value[key]}`)
        .join('&'));

    return {
        values,
        set,
        reset,
        active,
        fingerprint,
    };
}
