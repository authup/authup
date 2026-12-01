<script lang="ts">

import { TranslatorTranslationCommonKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { useTranslations } from '@authup/client-web-kit';
import { APermissionForm } from '@authup/client-web-components';
import type { Permission } from '@authup/core-kit';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';
import { LayoutSection } from '../../../config/layout/index.ts';

export default defineComponent({
    components: { APermissionForm, RecordSummaries },
    props: {
        entity: {
            type: Object as PropType<Permission>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GENERAL,
            },
        ]);

        const handleUpdated = (e: Permission) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            translationsDefault,
            section: LayoutSection.PERMISSIONS,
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
            <APermissionForm
                :entity="entity"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
        <RecordSummaries
            :section="section"
            :entity-id="entity.id"
        />
    </div>
</template>
