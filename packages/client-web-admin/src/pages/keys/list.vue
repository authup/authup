<script lang="ts">
import type { Key } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AKeysView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AKeysView,
        AEntityActivity,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.KEYS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.key.getStats(input);

        return {
            handleDeleted: (entity: Key) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Key) => context.buildRecordURL(AdminSectionName.KEYS, row.id) ?? sectionUrls.overviewUrl,
        };
    },
});
</script>
<template>
    <AKeysView
        :record-to="recordTo"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <AEntityActivity
                type="key"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </AKeysView>
</template>
