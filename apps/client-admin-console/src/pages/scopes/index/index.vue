<script lang="ts">
import type { Scope } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AScopesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AScopesView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.scope.getStats(input);

        return {
            handleDeleted: (entity: Scope) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Scope) => `/scopes/${row.id}`,
        };
    },
});
</script>
<template>
    <AScopesView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <EntityActivity
                type="scope"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </EntityActivity>
        </template>
    </AScopesView>
</template>
