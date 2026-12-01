<script lang="ts">
import type { TrustAnchor } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { ATrustAnchorDataView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        ATrustAnchorDataView,
        EntityActivity,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.trustAnchor.getStats(input);

        return {
            handleDeleted: (entity: TrustAnchor) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: TrustAnchor) => `/trust-anchors/${row.id}`,
        };
    },
});
</script>
<template>
    <ATrustAnchorDataView
        :record-to="recordTo"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <EntityActivity
                type="trustAnchor"
                :load="loadStats"
            />
        </template>
    </ATrustAnchorDataView>
</template>
