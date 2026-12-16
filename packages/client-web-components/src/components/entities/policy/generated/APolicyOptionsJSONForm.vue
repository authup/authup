<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import type { Policy } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { onChange, useTranslations, useUpdatedAt } from '@authup/client-web-kit';
import { isObject } from '@authup/kit';
import { VCFormGroup, VCFormTextarea } from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onBeforeUnmount,
    ref,
} from 'vue';
import { extractPolicyOptions } from './schema.ts';

/**
 * The options of a registered policy type that publishes no options schema,
 * or one without a field per option, edited as one JSON object. Emits `changed` with the object (a stored
 * option the text dropped as `null`), or `null` while the text is not one. The server validates either way.
 */
export default defineComponent({
    components: { VCFormGroup, VCFormTextarea },
    props: { entity: { type: Object as PropType<Partial<Policy>> } },
    emits: ['changed'],
    setup(props, { emit }) {
        const text = ref('');

        const parse = (input: string) : Record<string, unknown> | null => {
            if (input.trim() === '') {
                return {};
            }

            try {
                const value : unknown = JSON.parse(input);

                return isObject(value) ? value : null;
            } catch {
                return null;
            }
        };

        const parsed = computed(() => parse(text.value));

        // an update keeps what it omits: a stored option dropped from the
        // text is sent as null, which removes it
        let stored : string[] = [];

        const set = (input: string) => {
            text.value = input;

            const value = parse(input);

            emit('changed', value === null ? null : {
                ...Object.fromEntries(stored.map((key) => [key, null])),
                ...value,
            });
        };

        const assign = (entity?: Partial<Policy>) => {
            const options = extractPolicyOptions(entity);

            stored = Object.keys(options);

            set(Object.keys(options).length > 0 ? JSON.stringify(options, null, 2) : '');
        };

        const updatedAt = useUpdatedAt(() => props.entity as Policy);

        onChange(updatedAt, () => assign(props.entity));

        assign(props.entity);

        // a hidden editor neither blocks the submit nor supplies options
        onBeforeUnmount(() => emit('changed', {}));

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ATTRIBUTE_TYPE_JSON },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK_DATA_INVALID },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.POLICY_OPTIONS_JSON_HINT },
        ]);

        return {
            invalid: computed(() => parsed.value === null),
            set,
            text,
            translations,
        };
    },
});
</script>
<template>
    <VCFormGroup>
        <template #label>
            {{ translations.attributeTypeJson }}
        </template>
        <VCFormTextarea
            :model-value="text"
            :rows="8"
            class="font-mono text-sm"
            :aria-invalid="invalid"
            data-policy-options-json
            @update:model-value="set"
        />
        <p
            v-if="invalid"
            class="mt-1 text-sm text-error-600"
            data-policy-options-json-invalid
        >
            {{ translations.permissionCheckDataInvalid }}
        </p>
        <template #hint>
            {{ translations.policyOptionsJsonHint }}
        </template>
    </VCFormGroup>
</template>
