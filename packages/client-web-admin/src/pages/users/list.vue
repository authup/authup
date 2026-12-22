<script lang="ts">
import type { User } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AUsersView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import { AEntityActivity } from '../../stats/index.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AUsersView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.USERS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.user.getStats(input);

        return {
            handleDeleted: (entity: User) => emit('deleted', entity),
            loadStats,
            recordTo: (row: User) => context.buildRecordURL(AdminSectionName.USERS, row.id) ?? sectionUrls.overviewUrl,
        };
    },
});
</script>
<template>
    <AUsersView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="user"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </AUsersView>
</template>
