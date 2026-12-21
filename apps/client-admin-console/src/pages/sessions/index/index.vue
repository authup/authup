<script lang="ts">
import type { Session } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ASessionsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ASessionsView,
        EntityActivity,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.session.getStats(input);

        return {
            clientTo: (id: string) => `/clients/${id}`,
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Session) => `/sessions/${row.id}`,
            userTo: (id: string) => `/users/${id}`,
        };
    },
});
</script>
<template>
    <ASessionsView
        :record-to="recordTo"
        :user-to="userTo"
        :client-to="clientTo"
        @failed="handleFailed"
    >
        <template #header>
            <EntityActivity
                type="session"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </EntityActivity>
        </template>
    </ASessionsView>
</template>
