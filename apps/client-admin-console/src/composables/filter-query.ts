/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { ComputedRef, WatchSource, WritableComputedRef } from 'vue';
import { computed, watch } from 'vue';
import type { ReloadableCollection } from './path-scope.ts';
import { reloadCollection } from './path-scope.ts';
import type { LocationQuery, LocationQueryRaw, Router } from 'vue-router';
import { useRoute, useRouter } from 'vue-router';

export type FilterQuery<K extends string> = {
    /** The current value of every key, `''` when the route carries none. */
    values: ComputedRef<Record<K, string>>,
    /** A two-way binding onto one key, for `v-model`. */
    model: (key: K) => WritableComputedRef<string>,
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

/**
 * The writes waiting for the next navigation, one batch per router: the
 * filters and the table sort are separate instances writing the same query,
 * and a batch per instance would let one navigation drop the other's key.
 */
const pendingWrites = new WeakMap<Router, Record<string, string | undefined>>();

export function readFilterQueryValue(value: LocationQuery[string] | undefined) : string {
    return typeof value === 'string' ? value : '';
}

/**
 * A collection page's filters, kept in the route query so a filtered view
 * survives a reload and can be shared as a link.
 *
 * Writes made in the same tick are merged into ONE navigation: two
 * `router.replace` calls would each spread the query they read, and the
 * second would drop the first one's key. `extra` names keys another
 * composable writes (the folder scope's `path`): reset clears them too and
 * they count towards `active`, but this composable never reads them.
 */
export function useFilterQuery<K extends string>(
    keys: readonly K[],
    extra: readonly string[] = [],
) : FilterQuery<K> {
    const route = useRoute();
    const router = useRouter();

    const flush = () => {
        const patch = pendingWrites.get(router) ?? {};

        pendingWrites.delete(router);

        const query : LocationQueryRaw = { ...route.query };
        const entries = Object.entries(patch);

        for (const [key, value] of entries) {
            if (value) {
                query[key] = value;
            } else {
                delete query[key];
            }
        }

        router.replace({ query });
    };

    const write = (patch: Record<string, string | undefined>) => {
        let pending = pendingWrites.get(router);

        if (!pending) {
            pending = {};
            pendingWrites.set(router, pending);
            queueMicrotask(flush);
        }

        Object.assign(pending, patch);
    };

    const values = computed(() => {
        const output = {} as Record<K, string>;

        for (const key of keys) {
            output[key] = readFilterQueryValue(route.query[key]);
        }

        return output;
    });

    const set = (patch: Partial<Record<K, string>>) => write(patch);

    const model = (key: K) => computed<string>({
        get: () => values.value[key],
        set: (value) => write({ [key]: value ?? '' }),
    });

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
        model,
        set,
        reset,
        active,
        fingerprint,
    };
}
