<script lang="ts">
import type { Session } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ASessionsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { useRecordURL, useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ASessionsView,
        AEntityActivity,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.SESSIONS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.session.getStats(input);

        return {
            // no link to a page the host does not mount
            clientTo: useRecordURL(AdminSectionName.CLIENTS),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Session) => admin.buildRecordURL(AdminSectionName.SESSIONS, row.id) ?? sectionUrls.overviewUrl,
            userTo: useRecordURL(AdminSectionName.USERS),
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
                :audited="false"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </ASessionsView>
</template>
