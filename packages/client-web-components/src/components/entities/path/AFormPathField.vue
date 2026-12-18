<!--
  Copyright (c) 2026.
  Author Peter Placzek (tada5hi)
  For the full copyright and license information,
  view the LICENSE file that was distributed with this source code.
-->

<script lang="ts">
import { useTranslations } from '@authup/client-web-kit';
import type { Path } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { IFieldValidation } from '@ilingo/validup-vue';
import { defineQuery } from '@rapiq/core';
import type { FieldState } from '@validup/vue';
import { VCFormGroup } from '@vuecs/forms';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { AFormPathPicker } from './AFormPathPicker.ts';

/** The `pathId` field of a form whose record is filed in a folder. */
export default defineComponent({
    components: {
        AFormPathPicker,
        IFieldValidation,
        VCFormGroup,
    },
    props: {
        field: {
            type: Object as PropType<FieldState<string | null | undefined>>,
            required: true,
        },
        /** The realm of the record; without one it is a global record. */
        realmId: {
            type: String as PropType<string | null>,
            default: null,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
    },
    setup(props) {
        // A record is filed in a folder of its own realm or a global one, so a
        // global record takes global folders only.
        const query = computed(() => defineQuery<Path>({ filters: { realmId: [...(props.realmId ? [props.realmId] : []), null] } }));

        const onChange = (input: string[]) => {
            // eslint-disable-next-line vue/no-mutating-props
            props.field.$model.value = input[0] ?? null;
        };

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PATH },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PATH_HINT },
        ]);

        return {
            onChange,
            query,
            translations,
        };
    },
});
</script>
<template>
    <IFieldValidation
        v-slot="{ value }"
        :field="field"
    >
        <VCFormGroup :validation="value">
            <template #label>
                {{ translations.path }}
            </template>
            <template #default>
                <fieldset
                    :disabled="disabled"
                    class="m-0 min-w-0 border-0 p-0"
                >
                    <!-- a collection does not watch its query, so a new realm mounts a new picker -->
                    <AFormPathPicker
                        :key="realmId || 'global'"
                        :value="field.$model.value ?? ''"
                        :query="query"
                        @change="onChange"
                    />
                </fieldset>
            </template>
            <template #hint>
                {{ translations.pathHint }}
            </template>
        </VCFormGroup>
    </IFieldValidation>
</template>
