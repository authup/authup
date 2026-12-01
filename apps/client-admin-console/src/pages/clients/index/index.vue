<script lang="ts">
import type { Client } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AClientDataView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AClientDataView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.client.getStats(input);

        return {
            handleDeleted: (entity: Client) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Client) => `/clients/${row.id}`,
        };
    },
});
</script>
<template>
    <AClientDataView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <EntityActivity
                type="client"
                :load="loadStats"
            />
        </template>
    </AClientDataView>
</template>
