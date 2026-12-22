<script lang="ts">
import type { Path } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, APathsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        APathsView,
        AEntityActivity,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.PATHS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.path.getStats(input);

        return {
            handleDeleted: (entity: Path) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Path) => context.buildRecordURL(AdminSectionName.PATHS, row.id) ?? sectionUrls.overviewUrl,
        };
    },
});
</script>
<template>
    <APathsView
        :record-to="recordTo"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <AEntityActivity
                type="path"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </APathsView>
</template>
