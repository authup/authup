<!--
  - Copyright (c) 2024-2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { EntityType, IdentityProviderProtocol } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { Container } from 'validup';
import { useValidup } from '@validup/vue';
import { VCIcon } from '@vuecs/icon';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    reactive,
    ref,
} from 'vue';
import { extractValidupResultsFromChild, useIsEditing, useTranslations  } from '@authup/client-web-kit';
import {
    AFormSection,
    AFormSubmit,
    defineEntityManager,
    defineEntityVEmitOptions,
    useFormSectionOrder,
} from '../../utility/index.ts';
import AIdentityProviderBasicFields from './AIdentityProviderBasicFields.vue';
import { IDENTITY_PROVIDER_LDAP_FORM_SECTIONS } from './constants.ts';
import AIdentityProviderEnrollmentFields from './AIdentityProviderEnrollmentFields.vue';
import AIdentityProviderLdapConnectionFields from './AIdentityProviderLdapConnectionFields.vue';
import AIdentityProviderLdapCredentialsFields from './AIdentityProviderLdapCredentialsFields.vue';
import AIdentityProviderLdapGroupFields from './AIdentityProviderLdapGroupFields.vue';
import AIdentityProviderLdapUserFields from './AIdentityProviderLdapUserFields.vue';
import { AIdentityProviderProtocol } from './AIdentityProviderProtocol.ts';

export default defineComponent({
    components: {
        AFormSection,
        VCIcon,
        AFormSubmit,
        AIdentityProviderBasicFields,
        AIdentityProviderEnrollmentFields,
        AIdentityProviderLdapConnectionFields,
        AIdentityProviderLdapCredentialsFields,
        AIdentityProviderLdapGroupFields,
        AIdentityProviderLdapUserFields,
        AIdentityProviderProtocol,
    },
    props: {
        entity: {
            type: Object as PropType<IdentityProvider>,
            required: false,
            default: undefined,
        },
        realmId: {
            type: String,
            default: undefined,
        },
        /**
         * The sections to render, in order: a key of
         * `IDENTITY_PROVIDER_LDAP_FORM_SECTIONS`, `submit` for the button,
         * or a custom key with a `section-<key>` slot. The fields live in
         * sub-forms, so a section slot receives the record and `busy`. A
         * hidden section mounts no sub-form, so its fields are neither
         * validated nor submitted (the server refuses a create missing a
         * required one). A replacement registers its validup container under
         * a name the form submits: `basic`, `enrollment`, `connection`,
         * `credentials`, `user`, `group`.
         */
        sections: {
            type: Array as PropType<string[]>,
            default: undefined,
        },
    },
    emits: defineEntityVEmitOptions<IdentityProvider>(),
    setup(props, ctx) {
        const { order, isCustom } = useFormSectionOrder(() => props.sections, IDENTITY_PROVIDER_LDAP_FORM_SECTIONS, ctx.slots);
        const manager = defineEntityManager({
            type: EntityType.IDENTITY_PROVIDER,
            setup: ctx,
            props,
        });

        const isEditing = useIsEditing(manager.data);
        const busy = ref(false);
        // Parent collector — see APolicyForm for the same pattern.
        const v = useValidup(new Container(), reactive({}), { stopPropagation: true });

        const isInvalid = computed(() => {
            const slots = ['basic', 'enrollment', 'connection', 'credentials', 'group', 'user'] as const;

            return slots.some((slot) => !!v.$getResultsForChild(slot)?.$invalid.value);
        });

        const submit = async () => {
            if (busy.value || isInvalid.value) {
                return;
            }

            busy.value = true;

            try {
                const data: Partial<IdentityProvider> = {
                    ...extractValidupResultsFromChild(v, 'basic'),
                    ...extractValidupResultsFromChild(v, 'enrollment'),
                    ...extractValidupResultsFromChild(v, 'connection'),
                    ...extractValidupResultsFromChild(v, 'credentials'),
                    ...extractValidupResultsFromChild(v, 'group'),
                    ...extractValidupResultsFromChild(v, 'user'),
                    protocol: IdentityProviderProtocol.LDAP,
                };

                await manager.createOrUpdate(data);
            } finally {
                busy.value = false;
            }
        };

        const translationsSection = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GENERAL_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ENROLLMENT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_ENROLLMENT_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_SECURITY },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_SECURITY_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_CONNECTION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_CONNECTION_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_USERS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_USERS_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GROUPS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_GROUPS_HINT },
        ]);

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.BASIC,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.SECURITY,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.CONNECTION,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.USER,
                count: 1,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GROUP,
            },
        ]);

        return {
            isCustom,
            order,
            translationsSection,
            data: manager.data,
            busy,
            isEditing,
            isInvalid,
            ldapProtocol: IdentityProviderProtocol.LDAP,
            translations,
            submit,
        };
    },
});

</script>

<template>
    <form @submit.prevent="submit">
        <!--
            Disabled while a save is pending: the response re-initializes the
            form from the saved snapshot, so an edit typed meanwhile would be
            overwritten.
        -->
        <fieldset
            :disabled="busy"
            class="m-0 min-w-0 border-0 p-0"
        >
            <AIdentityProviderProtocol
                v-if="!data"
                :id="ldapProtocol"
                :key="ldapProtocol"
            >
                <template #default="element">
                    <div>
                        <h4 class="mb-3">
                            <VCIcon
                                :name="element.icon"
                                class="pe-1"
                            /> {{ element.name }}
                        </h4>
                    </div>
                </template>
            </AIdentityProviderProtocol>

            <template
                v-for="key in order()"
                :key="key"
            >
                <AFormSubmit
                    v-if="key === 'submit'"
                    data-section="submit"
                    :is-busy="busy"
                    :is-editing="isEditing"
                    :is-invalid="isInvalid"
                    @submit="submit"
                />
                <AFormSection
                    v-else-if="key === 'general'"
                    data-section="general"
                    :title="translationsSection.formSectionGeneral"
                    :description="translationsSection.formSectionGeneralHint"
                >
                    <slot
                        name="section-general"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="a-form-section-full">
                            <AIdentityProviderBasicFields :entity="data" />
                        </div>
                    </slot>
                </AFormSection>
                <AFormSection
                    v-else-if="key === 'enrollment'"
                    data-section="enrollment"
                    :title="translationsSection.formSectionEnrollment"
                    :description="translationsSection.formSectionEnrollmentHint"
                >
                    <slot
                        name="section-enrollment"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="a-form-section-full">
                            <AIdentityProviderEnrollmentFields
                                :entity="data"
                                :realm-id="realmId"
                            />
                        </div>
                    </slot>
                </AFormSection>
                <AFormSection
                    v-else-if="key === 'security'"
                    data-section="security"
                    :title="translationsSection.formSectionSecurity"
                    :description="translationsSection.formSectionSecurityHint"
                >
                    <slot
                        name="section-security"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="a-form-section-full">
                            <AIdentityProviderLdapCredentialsFields :entity="data" />
                        </div>
                    </slot>
                </AFormSection>
                <AFormSection
                    v-else-if="key === 'connection'"
                    data-section="connection"
                    :title="translationsSection.formSectionConnection"
                    :description="translationsSection.formSectionConnectionHint"
                >
                    <slot
                        name="section-connection"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="a-form-section-full">
                            <AIdentityProviderLdapConnectionFields :entity="data" />
                        </div>
                    </slot>
                </AFormSection>
                <AFormSection
                    v-else-if="key === 'users'"
                    data-section="users"
                    :title="translationsSection.formSectionUsers"
                    :description="translationsSection.formSectionUsersHint"
                >
                    <slot
                        name="section-users"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="a-form-section-full">
                            <AIdentityProviderLdapUserFields :entity="data" />
                        </div>
                    </slot>
                </AFormSection>
                <AFormSection
                    v-else-if="key === 'groups'"
                    data-section="groups"
                    :title="translationsSection.formSectionGroups"
                    :description="translationsSection.formSectionGroupsHint"
                >
                    <slot
                        name="section-groups"
                        :entity="data"
                        :busy="busy"
                    >
                        <div class="a-form-section-full">
                            <AIdentityProviderLdapGroupFields :entity="data" />
                        </div>
                    </slot>
                </AFormSection>
                <slot
                    v-else-if="isCustom(key)"
                    :name="`section-${key}`"
                    :entity="data"
                    :busy="busy"
                />
            </template>
        </fieldset>
    </form>
</template>
