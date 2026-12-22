<script lang="ts">
import type { Permission } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, APermissionsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        APermissionsView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.PERMISSIONS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.permission.getStats(input);

        return {
            handleDeleted: (entity: Permission) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Permission) => context.buildRecordURL(AdminSectionName.PERMISSIONS, row.id) ?? sectionUrls.overviewUrl,
        };
    },
});
</script>
<template>
    <APermissionsView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="permission"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </APermissionsView>
</template>
