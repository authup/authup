/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, User } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { defineQuery } from '@rapiq/core';
import type { FormOption } from '@vuecs/forms';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { ref, toValue, watch } from 'vue';

/** The client schema's `pagination.maxLimit`: the size of one page. */
export const FILTER_CLIENT_OPTIONS_LIMIT = 50;

/** How many pages the options walk, the folder tree's ceiling: 500 clients. */
export const FILTER_CLIENT_OPTIONS_PAGE_LIMIT = 10;

type FilterOptionsContext = {
    realmId: MaybeRefOrGetter<string | null | undefined>,
    enabled?: MaybeRefOrGetter<boolean>,
};

type FilterOptionsPage = {
    data: FormOption[],
    total?: number,
};

/**
 * Options walked page by page, so an entry past the first page can be
 * picked; reloaded when the realm or `enabled` changes, empty while disabled.
 */
function useFilterOptions(
    context: FilterOptionsContext,
    fetchPage: (realmId: string | null | undefined, offset: number) => Promise<FilterOptionsPage>,
) : Ref<FormOption[]> {
    const options = ref<FormOption[]>([]);

    let generation = 0;

    const load = async () => {
        const current = ++generation;

        if (!toValue(context.enabled ?? true)) {
            options.value = [];

            return;
        }

        try {
            const collected : FormOption[] = [];

            for (let page = 0; page < FILTER_CLIENT_OPTIONS_PAGE_LIMIT; page += 1) {
                const response = await fetchPage(toValue(context.realmId), page * FILTER_CLIENT_OPTIONS_LIMIT);

                if (current !== generation) {
                    return;
                }

                collected.push(...response.data);

                const total = response.total ?? collected.length;

                if (response.data.length === 0 || collected.length >= total) {
                    break;
                }
            }

            options.value = collected;
        } catch {
            if (current === generation) {
                options.value = [];
            }
        }
    };

    watch(
        () => [toValue(context.realmId), toValue(context.enabled ?? true)],
        () => {
            load();
        },
        { immediate: true },
    );

    return options;
}

/**
 * The clients a "client" filter offers: the realm's own and the global
 * ones, by name. `enabled` gates the request on `CLIENT_READ`, without which
 * the list stays empty and the page hides the field.
 */
export function useClientFilterOptions(context: FilterOptionsContext) : Ref<FormOption[]> {
    const httpClient = injectHTTPClient();

    return useFilterOptions(context, async (realmId, offset) => {
        const response = await httpClient.client.getMany(defineQuery<Client>({
            filters: { realmId: [realmId ?? null, null] },
            sorts: { name: 'ASC' },
            pagination: { limit: FILTER_CLIENT_OPTIONS_LIMIT, offset },
        }));

        return {
            data: response.data.map((client) => ({ value: client.id, label: client.displayName || client.name })),
            total: response.meta?.total,
        };
    });
}

/**
 * The users a "performed by" filter offers: the realm's own, by name.
 * `enabled` gates the request on `USER_READ`.
 */
export function useUserFilterOptions(context: FilterOptionsContext) : Ref<FormOption[]> {
    const httpClient = injectHTTPClient();

    return useFilterOptions(context, async (realmId, offset) => {
        const response = await httpClient.user.getMany(defineQuery<User>({
            ...(realmId ? { filters: { realmId } } : {}),
            sorts: { name: 'ASC' },
            pagination: { limit: FILTER_CLIENT_OPTIONS_LIMIT, offset },
        }));

        return {
            data: response.data.map((user) => ({ value: user.id, label: user.displayName || user.name })),
            total: response.meta?.total,
        };
    });
}
