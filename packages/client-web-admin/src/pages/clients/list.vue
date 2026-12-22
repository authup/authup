<script lang="ts">
import type { Client } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AClientsView, AEntityCollectionPresentationSwitch } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import { AEntityActivity } from '../../stats/index.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AClientsView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.CLIENTS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.client.getStats(input);

        return {
            handleDeleted: (entity: Client) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Client) => context.buildRecordURL(AdminSectionName.CLIENTS, row.id) ?? sectionUrls.overviewUrl,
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
