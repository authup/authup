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
} from '../../utility/index.ts';
import AIdentityProviderBasicFields from './AIdentityProviderBasicFields.vue';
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
    },
    emits: defineEntityVEmitOptions<IdentityProvider>(),
    setup(props, ctx) {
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

            <AFormSection
                :title="translationsSection.formSectionGeneral"
                :description="translationsSection.formSectionGeneralHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderBasicFields :entity="data" />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionEnrollment"
                :description="translationsSection.formSectionEnrollmentHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderEnrollmentFields
                        :entity="data"
                        :realm-id="realmId"
                    />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionSecurity"
                :description="translationsSection.formSectionSecurityHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderLdapCredentialsFields :entity="data" />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionConnection"
                :description="translationsSection.formSectionConnectionHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderLdapConnectionFields :entity="data" />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionUsers"
                :description="translationsSection.formSectionUsersHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderLdapUserFields :entity="data" />
                </div>
            </AFormSection>
            <AFormSection
                :title="translationsSection.formSectionGroups"
                :description="translationsSection.formSectionGroupsHint"
            >
                <div class="a-form-section-full">
                    <AIdentityProviderLdapGroupFields :entity="data" />
                </div>
            </AFormSection>

            <AFormSubmit
                :is-busy="busy"
                :is-editing="isEditing"
                :is-invalid="isInvalid"
                @submit="submit"
            />
        </fieldset>
    </form>
</template>
