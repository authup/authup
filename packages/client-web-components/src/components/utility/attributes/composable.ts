/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeValue } from '@authup/core-kit';
import type { Ref } from 'vue';
import { ref, watch } from 'vue';
import type { AttributesRecord } from './types.ts';

/**
 * The stored custom attributes of the record a form edits. A saved row
 * carries `attributes` only when the write named them, so a record of the
 * same id without the key keeps the map read before.
 */
export function useStoredAttributes(
    record: Ref<AttributesRecord | null | undefined>,
) : Ref<Record<string, AttributeValue> | undefined> {
    const output = ref<Record<string, AttributeValue>>();
    let id : string | undefined;

    watch(record, (next) => {
        if (!next) {
            id = undefined;
            output.value = undefined;

            return;
        }

        if (typeof next.attributes !== 'undefined') {
            output.value = next.attributes;
        } else if (next.id !== id) {
            output.value = undefined;
        }

        id = next.id;
    }, { immediate: true });

    return output;
}
