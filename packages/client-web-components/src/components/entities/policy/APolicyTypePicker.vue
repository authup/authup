<script lang="ts">
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onMounted,
    ref,
} from 'vue';
import type { FormOption } from '@vuecs/forms';
import { VCBadge } from '@vuecs/elements';
import { BuiltInPolicyType } from '@authup/access';
import {
    TranslatorTranslationClientKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslationsForNamespace } from '@authup/client-web-kit';
import { usePolicyTypes } from './composables.ts';
import { POLICY_TYPE_TRANSLATION_KEYS } from './policy-type.ts';

type PickerOption = FormOption & { custom?: boolean };

export default defineComponent({
    components: { VCBadge },
    props: {
        type: { type: String },
        types: { type: Array as PropType<(FormOption | string)[]> },
    },
    emits: ['pick'],
    setup(props, setup) {
        const translationsClient = useTranslationsForNamespace(
            TranslatorTranslationNamespace.CLIENT,
            [
                { key: TranslatorTranslationClientKey.POLICY_TYPE_COMPOSITE },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_DATE },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_TIME },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_ATTRIBUTE_NAMES },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_ATTRIBUTES },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_REALM_MATCH },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_CLIENT_MATCH },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_IDENTITY },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_PERMISSION_BINDING },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_CUSTOM },
            ],
        );

        const policyTypes = usePolicyTypes();

        onMounted(() => {
            if (!props.types) {
                policyTypes.load();
            }
        });

        const buildLabel = (type: string) => {
            const key = POLICY_TYPE_TRANSLATION_KEYS[type as keyof typeof POLICY_TYPE_TRANSLATION_KEYS];

            if (key) {
                return translationsClient[key];
            }

            return type;
        };

        const option = ref<string | null>(null);
        const options = computed<PickerOption[]>(() => {
            if (props.types) {
                return props.types.map((type) => {
                    if (typeof type === 'string') {
                        return {
                            label: buildLabel(type),
                            value: type,
                        } satisfies FormOption;
                    }

                    return type;
                });
            }

            const builtIn : PickerOption[] = Object.values(BuiltInPolicyType)
                .map((type: string) => ({
                    label: buildLabel(type),
                    value: type,
                }));

            // the types the deployment registers follow the built-in ones
            const custom : PickerOption[] = (policyTypes.data.value || [])
                .filter((description) => !description.builtIn)
                .map((description) => ({
                    label: description.type,
                    value: description.type,
                    custom: true,
                }));

            return [...builtIn, ...custom];
        });

        if (props.type) {
            option.value = props.type;
        }

        const pick = (val: string) => {
            option.value = val;
            setup.emit('pick', val);
        };

        const translations = useTranslationsForNamespace(
            TranslatorTranslationNamespace.FIELD,
            [
                { key: TranslatorTranslationFieldKey.TYPE },
            ],
        );

        return {
            option,
            options,
            pick,
            translations,
            translationsClient,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-2">
        <div>
            <h6>{{ translations.type }}</h6>

            <div class="flex flex-row gap-2 flex-wrap">
                <template
                    v-for="(item, key) in options"
                    :key="key"
                >
                    <div
                        :class="{'active': item.value === option}"
                        class="flex flex-col gap-1 text-center a-picker-item"
                        @click.prevent="pick(`${item.value}`)"
                    >
                        <div class="flex flex-row items-center justify-center gap-2">
                            {{ item.label }}
                            <VCBadge
                                v-if="item.custom"
                                color="info"
                                variant="soft"
                                data-picker-custom
                            >
                                {{ translationsClient.policyTypeCustom }}
                            </VCBadge>
                        </div>
                    </div>
                </template>
            </div>
        </div>
    </div>
</template>
