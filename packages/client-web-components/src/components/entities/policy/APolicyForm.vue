<script lang="ts">
import { VCFormSection } from '@vuecs/forms';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
} from 'vue';
import { Container } from 'validup';
import { useValidup } from '@validup/vue';
import type { Policy } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    extractValidupResultsFromChild,
    injectHTTPClient,
    useIsEditing,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import {
    AFormSubmit,
    defineEntityManager,
    useFormSectionOrder,
} from '../../utility/index.ts';
import { POLICY_FORM_SECTIONS } from './constants.ts';
import APolicyBasicForm from './APolicyBasicForm.vue';
import APolicyTypePicker from './APolicyTypePicker.vue';
import AAttributeNamesPolicyForm from './attribute-names/AAttributeNamesPolicyForm.vue';
import ACompositePolicyForm from './composite/ACompositePolicyForm.vue';
import ADatePolicyForm from './date/ADatePolicyForm.vue';
import AClientMatchPolicyForm from './client-match/AClientMatchPolicyForm.vue';
import ARealmMatchPolicyForm from './realm-match/ARealmMatchPolicyForm.vue';
import ATimePolicyForm from './time/ATimePolicyForm.vue';
import AIdentityPolicyForm from './identity/AIdentityPolicyForm.vue';

export default defineComponent({
    components: {
        VCFormSection,
        AFormSubmit,
        APolicyTypePicker,
        APolicyBasicForm,
    },
    props: {
        entity: { type: Object as PropType<Policy> },
        type: { type: String as PropType<string> },
        /**
         * The sections to render, in order: a key of `POLICY_FORM_SECTIONS`,
         * `submit` for the button, or a custom key with a `section-<key>`
         * slot. The fields live in sub-forms, so a section slot receives the
         * record and `busy`. A hidden section mounts no sub-form, so its
         * fields are neither validated nor submitted (the server refuses a
         * create missing a required one). A replacement registers its validup
         * container under `basic` or `type` to be validated and submitted.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, POLICY_FORM_SECTIONS, ctx.slots);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const typeComponents: Record<string, any> = {
            [BuiltInPolicyType.IDENTITY]: AIdentityPolicyForm,
            [BuiltInPolicyType.REALM_MATCH]: ARealmMatchPolicyForm,
            [BuiltInPolicyType.CLIENT_MATCH]: AClientMatchPolicyForm,
            [BuiltInPolicyType.COMPOSITE]: ACompositePolicyForm,
            [BuiltInPolicyType.DATE]: ADatePolicyForm,
            [BuiltInPolicyType.TIME]: ATimePolicyForm,
            [BuiltInPolicyType.ATTRIBUTE_NAMES]: AAttributeNamesPolicyForm,
        };

        const httpClient = injectHTTPClient();
        const manager = defineEntityManager({
            type: EntityType.POLICY,
            setup: ctx,
            props,
        });

        const isEditing = useIsEditing(manager.data);

        const typeComputed = computed<string | null>(() => {
            if (manager.data.value) {
                return manager.data.value.type;
            }

            if (props.type) {
                return props.type;
            }

            return null;
        });

        // Parent collector — the empty `Container` + empty state
        // make this a registration-only Composable that aggregates the
        // 'basic' + 'type' child slots via `$getResultsForChild`.
        // `stopPropagation: true` mirrors vuelidate's `$stopPropagation`
        // — don't register THIS form with an even-higher-level collector
        // (no real one exists today, but it future-proofs the contract).
        const v = useValidup(new Container(), reactive({}), { stopPropagation: true });

        // The parent's `$invalid` only includes the parent's own issues
        // (which is always empty here); aggregate the children's status
        // for the submit gate.
        const isInvalidComputed = computed(() => {
            const basic = v.$getResultsForChild('basic');
            const type = v.$getResultsForChild('type');

            return !typeComputed.value ||
                !!basic?.$invalid.value ||
                !!type?.$invalid.value;
        });

        const submit = async () => {
            if (isInvalidComputed.value) {
                return;
            }

            const {
                items = [],
                ...data
            } = {
                ...extractValidupResultsFromChild(v, 'basic'),
                ...extractValidupResultsFromChild(v, 'type'),
            } as Partial<Omit<Policy, 'children'>> & { items: string[] };

            if (typeComputed.value) {
                data.type = typeComputed.value;
            }

            await manager.createOrUpdate(data);

            if (manager.data.value) {
                if (items.length > 0) {
                    for (const item of items) {
                        await httpClient.policy.update(item, { parentId: manager.data.value.id });
                    }
                }
            }
        };

        const translationsSection = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
                { key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
                { key: TranslatorTranslationAppKey.FORM_SECTION_CONFIGURATION },
                { key: TranslatorTranslationAppKey.FORM_SECTION_CONFIGURATION_HINT },
            ],
        );

        return {
            isCustom,
            // a known type's fields, or a host's own (default or section slot);
            // a function, not a computed: slots are not reactive
            hasConfiguration: () => !!typeComputed.value && (
                typeComputed.value in typeComponents ||
                !!ctx.slots.default ||
                !!ctx.slots['section-configuration']
            ),
            order,
            typeComputed,
            typeComponents,
            data: manager.data,
            busy: manager.busy,
            isEditing,
            isInvalid: isInvalidComputed,
            submit,
            translationsSection,
        };
    },
});
</script>
<template>
    <fieldset
        :disabled="busy"
        class="m-0 min-w-0 border-0 p-0"
    >
        <!--
            Disabled while a save is pending: the response re-initializes
            the form from the saved snapshot, so an edit typed meanwhile
            would be overwritten.
        -->
        <div class="flex flex-col">
            <template
                v-for="key in order()"
                :key="key"
            >
                <div v-if="key === 'submit'">
                    <AFormSubmit
                        data-section="submit"
                        :is-invalid="isInvalid"
                        :is-busy="busy"
                        :is-editing="isEditing"
                        @submit="submit"
                    />
                </div>
                <VCFormSection
                    v-else-if="key === 'general'"
                    title-tag="h2"
                    data-section="general"
                    :title="translationsSection.formSectionGeneral"
                    :description="translationsSection.formSectionGeneralHint"
                >
                    <slot
                        name="section-general"
                        :entity="data"
                        :busy="busy"
                    >
                        <APolicyBasicForm
                            class="vc-form-section-full"
                            :entity="data"
                            :type="typeComputed"
                        />
                    </slot>
                </VCFormSection>
                <VCFormSection
                    v-else-if="key === 'configuration' && typeComputed && hasConfiguration()"
                    title-tag="h2"
                    data-section="configuration"
                    :title="translationsSection.formSectionConfiguration"
                    :description="translationsSection.formSectionConfigurationHint"
                >
                    <slot
                        name="section-configuration"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="vc-form-section-full">
                            <slot
                                name="default"
                                :entity="entity"
                            >
                                <template v-if="typeComputed in typeComponents">
                                    <component
                                        :is="typeComponents[typeComputed]"
                                        :entity="entity"
                                        :busy="busy"
                                    />
                                </template>
                            </slot>
                        </div>
                    </slot>
                </VCFormSection>
                <slot
                    v-else-if="isCustom(key)"
                    :name="`section-${key}`"
                    :entity="data"
                    :busy="busy"
                />
            </template>
        </div>
    </fieldset>
</template>
