<script lang="ts">

import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import { AFormSection, AUserForm, AUserPasswordForm } from '@authup/client-web-components';
import type { User } from '@authup/core-kit';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';
import { LayoutSection } from '../../../config/layout/index.ts';

export default defineComponent({
    components: {
        AFormSection,
        AUserForm,
        AUserPasswordForm,
        RecordSummaries,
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
        ]);

        const handleUpdated = (e: User) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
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
        />
        <AFormSection
            :title="translationsApp.formSectionPassword"
            :description="translationsApp.formSectionPasswordHint"
        >
            <AUserPasswordForm
                :id="entity.id"
                class="a-form-section-full"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </AFormSection>
    </div>
</template>
