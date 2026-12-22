<script lang="ts">
import type { Session } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ASessionsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ASessionsView,
        AEntityActivity,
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
            <AEntityActivity
                type="session"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </ASessionsView>
</template>
