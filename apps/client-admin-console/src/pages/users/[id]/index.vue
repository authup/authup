<script lang="ts">

import { TranslatorTranslationCommonKey, TranslatorTranslationFieldKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { AUserForm, AUserPasswordForm, useTranslations } from '@authup/client-web-kit';
import type { User } from '@authup/core-kit';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import RecordSummary from '../../../components/record/RecordSummary.vue';
import { useVisibleViews } from '../../../composables/record-views.ts';
import { LayoutSection } from '../../../config/layout/index.ts';

export default defineComponent({
    components: {
        AUserForm,
        AUserPasswordForm,
        RecordSummary,
    },
    props: {
        entity: {
            type: Object as PropType<User>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    async setup(props, { emit }) {
        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GENERAL,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.PASSWORD,
            },
        ]);

        // Resolves permissions through inject(): synchronously, before any await.
        const visible = useVisibleViews(LayoutSection.USERS);
        const summaryViews = computed(() => visible.value.filter((view) => view.summary));

        const handleUpdated = (e: User) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            translationsDefault,
            summaryViews,
        };
    },
});
</script>
<template>
    <div class="grid gap-6 lg:grid-cols-3">
        <div class="lg:col-span-2">
            <h6 class="title">
                {{ translationsDefault.general }}
            </h6>

            <AUserForm
                :entity="entity"
                :realm-id="entity.realmId"
                @updated="handleUpdated"
                @failed="handleFailed"
            />

            <h6 class="title mt-4">
                {{ translationsDefault.password }}
            </h6>

            <AUserPasswordForm
                :id="entity.id"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
        <div
            class="flex flex-col gap-4"
            data-record-summaries
        >
            <RecordSummary
                v-for="view in summaryViews"
                :key="view.key"
                :view="view"
                :base="`/users/${entity.id}`"
                :entity-id="entity.id"
            />
        </div>
    </div>
</template>
