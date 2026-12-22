<script lang="ts">
import type { Policy } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, APoliciesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        APoliciesView,
        AEntityActivity,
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
            <AEntityActivity
                type="policy"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </APoliciesView>
</template>
