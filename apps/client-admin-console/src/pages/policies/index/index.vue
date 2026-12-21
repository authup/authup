<script lang="ts">
import type { Policy } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, APoliciesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        APoliciesView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.policy.getStats(input);

        return {
            handleDeleted: (entity: Policy) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Policy) => `/policies/${row.id}`,
        };
    },
});
</script>
<template>
    <APoliciesView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <EntityActivity
                type="policy"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </EntityActivity>
        </template>
    </APoliciesView>
</template>
