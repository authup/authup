/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { injectHTTPClient } from '@authup/client-web-kit';
import type { SchemaDescription } from '@rapiq/core';
import type { Ref } from 'vue';
import { ref, watch } from 'vue';
import { buildAttributesRuleFields } from '../attributes/rules/index.ts';
import type { AttributesRuleField } from '../attributes/rules/index.ts';

/**
 * The fields of the resource a policy names, read from the server's
 * schemas once per form. Without a resource, or without its schema,
 * there are none and every field is typed in.
 */
export function usePolicyResourceFields(resource: () => string | null) : Ref<AttributesRuleField[]> {
    const client = injectHTTPClient();
    const fields = ref<AttributesRuleField[]>([]);
    let schemas : Promise<SchemaDescription[]> | undefined;

    watch(resource, async (name) => {
        fields.value = [];

        if (!name) {
            return;
        }

        try {
            schemas ??= client.schema.getMany().then((response) => response.data);

            const schema = (await schemas).find((entry) => entry.name === name);

            if (resource() === name) {
                fields.value = buildAttributesRuleFields(schema);
            }
        } catch {
            schemas = undefined;
        }
    }, { immediate: true });

    return fields;
}
