<script lang="ts">
import type { Client } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AClientsView, AEntityCollectionPresentationSwitch } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AClientsView,
        AEntityActivity,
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
    <AClientsView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="client"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </AClientsView>
</template>
