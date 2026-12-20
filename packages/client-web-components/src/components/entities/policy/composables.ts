/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyTypeDescription } from '@authup/core-http-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import type { Ref } from 'vue';
import { ref } from 'vue';

export type PolicyTypesState = {
    /**
     * Every type the server evaluates. `null` until loaded, and for good
     * when the server does not answer (an older server, or a caller lacking
     * the permission read): a consumer then knows the built-in types only.
     */
    data: Ref<PolicyTypeDescription[] | null>,
    loaded: Ref<boolean>,
    load: () => Promise<void>,
};

/**
 * The policy types of the server, loaded on the first `load()` only.
 */
export function usePolicyTypes() : PolicyTypesState {
    const httpClient = injectHTTPClient();
    const data = ref<PolicyTypeDescription[] | null>(null);
    const loaded = ref(false);

    let pending : Promise<void> | undefined;

    const load = () => {
        if (!pending) {
            pending = httpClient.policy.getTypes()
                .then((response) => {
                    data.value = response.data;
                })
                .catch(() => {
                    data.value = null;
                })
                .finally(() => {
                    loaded.value = true;
                });
        }

        return pending;
    };

    return {
        data,
        loaded,
        load,
    };
}
