<script lang="ts">
import type { Session } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ASessionsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ASessionsView,
        AEntityActivity,
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.SESSIONS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.session.getStats(input);

        return {
            // no link into a section the host does not mount
            clientTo: context.findSection(AdminSectionName.CLIENTS) ?
                (id: string) => context.buildRecordURL(AdminSectionName.CLIENTS, id)! :
                undefined,
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Session) => context.buildRecordURL(AdminSectionName.SESSIONS, row.id) ?? sectionUrls.overviewUrl,
            userTo: context.findSection(AdminSectionName.USERS) ?
                (id: string) => context.buildRecordURL(AdminSectionName.USERS, id)! :
                undefined,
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
