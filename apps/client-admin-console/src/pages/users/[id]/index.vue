<script lang="ts">

import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import { AFormSection, AUserForm, AUserPasswordForm } from '@authup/client-web-components';
import type { User } from '@authup/core-kit';
import type { PropType } from 'vue';
import { VCButton } from '@vuecs/button';
import { VCModal, VCModalContent, VCModalTitle } from '@vuecs/overlays';
import { defineComponent, ref } from 'vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';
import { LayoutSection } from '../../../config/layout/index.ts';

export default defineComponent({
    components: {
        AFormSection,
        AUserForm,
        AUserPasswordForm,
        RecordSummaries,
        VCButton,
        VCModal,
        VCModalContent,
        VCModalTitle,
    },
    props: {
        entity: {
            type: Object as PropType<User>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    async setup(props, { emit }) {
        const translationsApp = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_PASSWORD },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FORM_SECTION_PASSWORD_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.USER_PASSWORD_CHANGE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.USER_PASSWORD_CHANGE_HINT },
        ]);

        const passwordOpen = ref(false);

        const handleUpdated = (e: User) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const handlePasswordUpdated = (e: User) => {
            passwordOpen.value = false;
            emit('updated', e);
        };

        return {
            handlePasswordUpdated,
            handleUpdated,
            passwordOpen,
            handleFailed,
            translationsApp,
            section: LayoutSection.USERS,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-6">
        <RecordSummaries
            :section="section"
            :entity-id="entity.id"
        />
        <AUserForm
            :entity="entity"
            :realm-id="entity.realmId"
            @updated="handleUpdated"
            @failed="handleFailed"
        >
            <template #sections>
                <AFormSection
                    :title="translationsApp.formSectionPassword"
                    :description="translationsApp.formSectionPasswordHint"
                >
                    <div class="a-form-section-full flex items-center justify-between gap-4 py-3">
                        <span class="text-xs text-fg-muted">{{ translationsApp.userPasswordChangeHint }}</span>
                        <VCButton
                            type="button"
                            size="sm"
                            color="neutral"
                            variant="outline"
                            data-password-open
                            :label="translationsApp.userPasswordChange"
                            @click="passwordOpen = true"
                        />
                    </div>
                </AFormSection>
            </template>
        </AUserForm>
        <!-- teleported out of the user form, so the two forms never nest -->
        <VCModal v-model:open="passwordOpen">
            <VCModalContent>
                <VCModalTitle class="mb-3">
                    {{ translationsApp.formSectionPassword }}
                </VCModalTitle>
                <AUserPasswordForm
                    :id="entity.id"
                    @updated="handlePasswordUpdated"
                    @failed="handleFailed"
                />
            </VCModalContent>
        </VCModal>
    </div>
</template>
