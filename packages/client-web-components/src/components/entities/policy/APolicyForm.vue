<script lang="ts">
import { VCFormSection } from '@vuecs/forms';
import { VCBadge, VCDescriptionList } from '@vuecs/elements';
import type { DescriptionListItem } from '@vuecs/elements';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
    watch,
} from 'vue';
import { Container } from 'validup';
import { useValidup } from '@validup/vue';
import type { Policy } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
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
import { usePolicyTypes } from './composables.ts';
import APolicyGeneratedForm from './generated/APolicyGeneratedForm.vue';
import APolicyOptionsJSONForm from './generated/APolicyOptionsJSONForm.vue';
import { extractPolicyOptions, hasGeneratedFields } from './generated/schema.ts';
import APolicyBasicForm from './APolicyBasicForm.vue';
import APolicyTypePicker from './APolicyTypePicker.vue';
import AAttributeNamesPolicyForm from './attribute-names/AAttributeNamesPolicyForm.vue';
import AAttributesPolicyForm from './attributes/AAttributesPolicyForm.vue';
import ACompositePolicyForm from './composite/ACompositePolicyForm.vue';
import ADatePolicyForm from './date/ADatePolicyForm.vue';
import AClientMatchPolicyForm from './client-match/AClientMatchPolicyForm.vue';
import ARealmMatchPolicyForm from './realm-match/ARealmMatchPolicyForm.vue';
import ATimePolicyForm from './time/ATimePolicyForm.vue';
import AIdentityPolicyForm from './identity/AIdentityPolicyForm.vue';
import { useServerIssues } from '../../../core/index.ts';

export default defineComponent({
    components: {
        APolicyGeneratedForm,
        APolicyOptionsJSONForm,
        VCBadge,
        VCDescriptionList,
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
            [BuiltInPolicyType.ATTRIBUTES]: AAttributesPolicyForm,
        };

        const httpClient = injectHTTPClient();
        const manager = defineEntityManager({
            type: EntityType.POLICY,
            setup: ctx,
            props,
            onFailed: (error) => showServerIssues(error),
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
        const showServerIssues = useServerIssues(() => [
            v.$getResultsForChild('basic'),
            v.$getResultsForChild('type'),
        ]);

        // The parent's `$invalid` only includes the parent's own issues
        // (which is always empty here); aggregate the children's status
        // for the submit gate.
        // A type the console has no form for: its options come from the
        // description the server publishes, else as one JSON object, and a
        // type the server does not register stays read only.
        const policyTypes = usePolicyTypes();

        const isBuiltInType = (type: string) => (Object.values(BuiltInPolicyType) as string[]).includes(type);

        watch(typeComputed, (type) => {
            if (type && !isBuiltInType(type)) {
                policyTypes.load();
            }
        }, { immediate: true });

        const configurationMode = computed<'component' | 'generated' | 'json' | 'unregistered' | null>(() => {
            const type = typeComputed.value;

            if (!type) {
                return null;
            }

            if (Object.hasOwn(typeComponents, type)) {
                return 'component';
            }

            if (isBuiltInType(type) || !policyTypes.loaded.value) {
                return null;
            }

            // no list at all (a server predating it): let the server judge
            if (!policyTypes.data.value) {
                return 'json';
            }

            const description = policyTypes.data.value.find((item) => item.type === type);

            if (!description) {
                return 'unregistered';
            }

            return description.options && hasGeneratedFields(description.options) ? 'generated' : 'json';
        });

        const optionsSchema = computed(() => policyTypes.data.value?.find((item) => item.type === typeComputed.value)?.options ?? null);

        const jsonOptions = ref<Record<string, unknown> | null>({});
        const handleJSONOptions = (value: Record<string, unknown> | null) => {
            jsonOptions.value = value;
        };

        const storedOptions = computed<DescriptionListItem[]>(() => Object.entries(extractPolicyOptions(manager.data.value))
            .map(([key, value]) => ({
                key,
                label: key,
                value: typeof value === 'string' ? value : JSON.stringify(value),
            })));

        const isInvalidComputed = computed(() => {
            const basic = v.$getResultsForChild('basic');
            const type = v.$getResultsForChild('type');

            return !typeComputed.value ||
                !!basic?.$invalid.value ||
                !!type?.$invalid.value ||
                (configurationMode.value === 'json' && jsonOptions.value === null);
        });

        const submit = async () => {
            if (isInvalidComputed.value) {
                return;
            }

            const data = {
                ...extractValidupResultsFromChild(v, 'basic'),
                ...extractValidupResultsFromChild(v, 'type'),
                // an option, never a column the general section owns
                ...(configurationMode.value === 'json' && jsonOptions.value ? extractPolicyOptions(jsonOptions.value) : {}),
            } as Partial<Omit<Policy, 'children'>> & { items?: string[] };

            // the composite form's child selection, not an option
            let items : string[] = [];

            if (typeComputed.value === BuiltInPolicyType.COMPOSITE) {
                items = data.items ?? [];
                delete data.items;
            }

            if (typeComputed.value) {
                data.type = typeComputed.value;
            }

            await manager.createOrUpdate(data);

            if (manager.data.value) {
                for (const item of items) {
                    await httpClient.policy.update(item, { parentId: manager.data.value.id });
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

        const translationsType = useTranslationsForNamespace(
            TranslatorTranslationNamespace.CLIENT,
            [
                { key: TranslatorTranslationClientKey.POLICY_TYPE_NOT_REGISTERED },
                { key: TranslatorTranslationClientKey.POLICY_TYPE_NOT_REGISTERED_HINT },
            ],
        );

        return {
            isCustom,
            // a known type's fields, or a host's own (default or section slot);
            // a function, not a computed: slots are not reactive
            hasConfiguration: () => !!typeComputed.value && (
                !!configurationMode.value ||
                !!ctx.slots.default ||
                !!ctx.slots['section-configuration']
            ),
            configurationMode,
            handleJSONOptions,
            optionsSchema,
            storedOptions,
            translationsType,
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
                    <template
                        v-if="configurationMode === 'unregistered'"
                        #title
                    >
                        <span class="flex flex-row flex-wrap items-center gap-2">
                            {{ translationsSection.formSectionConfiguration }}
                            <VCBadge
                                color="warning"
                                variant="soft"
                                data-policy-type-unregistered
                            >
                                {{ typeComputed }} · {{ translationsType.policyTypeNotRegistered }}
                            </VCBadge>
                        </span>
                    </template>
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
                                <template v-if="configurationMode === 'component'">
                                    <component
                                        :is="typeComponents[typeComputed]"
                                        :entity="entity"
                                        :busy="busy"
                                    />
                                </template>
                                <APolicyGeneratedForm
                                    v-else-if="configurationMode === 'generated' && optionsSchema"
                                    :key="typeComputed"
                                    :entity="entity"
                                    :schema="optionsSchema"
                                />
                                <APolicyOptionsJSONForm
                                    v-else-if="configurationMode === 'json'"
                                    :key="typeComputed"
                                    :entity="entity"
                                    @changed="handleJSONOptions"
                                />
                                <div
                                    v-else-if="configurationMode === 'unregistered'"
                                    class="flex flex-col gap-2"
                                >
                                    <p class="text-sm text-fg-muted">
                                        {{ translationsType.policyTypeNotRegisteredHint }}
                                    </p>
                                    <VCDescriptionList
                                        :items="storedOptions"
                                        data-policy-options-stored
                                    />
                                </div>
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
