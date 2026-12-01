<script lang="ts">
import type { Path } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { APathDataView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        APathDataView,
        EntityActivity,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.path.getStats(input);

        return {
            handleDeleted: (entity: Path) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Path) => `/paths/${row.id}`,
        };
    },
});
</script>
<template>
    <APathDataView
        :record-to="recordTo"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <EntityActivity
                type="path"
                :load="loadStats"
            />
        </template>
    </APathDataView>
</template>
