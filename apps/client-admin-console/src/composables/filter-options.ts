/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { defineQuery } from '@rapiq/core';
import type { FormOption } from '@vuecs/forms';
import type { MaybeRefOrGetter, Ref } from 'vue';
import { ref, toValue, watch } from 'vue';

/** The client schema's `pagination.maxLimit`: one request, no paging. */
export const FILTER_CLIENT_OPTIONS_LIMIT = 50;

/**
 * The clients a "client" filter offers: the realm's own and the global
 * ones, by name, one page of them. `enabled` gates the request on
 * `CLIENT_READ`, without which the list stays empty and the page hides the
 * field.
 */
export function useClientFilterOptions(context: {
    realmId: MaybeRefOrGetter<string | null | undefined>,
    enabled?: MaybeRefOrGetter<boolean>,
}) : Ref<FormOption[]> {
    const httpClient = injectHTTPClient();
    const options = ref<FormOption[]>([]);

    let generation = 0;

    const load = async () => {
        const current = ++generation;

        if (!toValue(context.enabled ?? true)) {
            options.value = [];

            return;
        }

        try {
            const response = await httpClient.client.getMany(defineQuery<Client>({
                filters: { realmId: [toValue(context.realmId) ?? null, null] },
                sorts: { name: 'ASC' },
                pagination: { limit: FILTER_CLIENT_OPTIONS_LIMIT },
            }));

            if (current !== generation) {
                return;
            }

            options.value = response.data.map((client) => ({
                value: client.id,
                label: client.displayName || client.name,
            }));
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
