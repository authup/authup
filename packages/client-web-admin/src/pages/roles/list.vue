<script lang="ts">
import type { Role } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ARolesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ARolesView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.ROLES);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.role.getStats(input);

        return {
            handleDeleted: (entity: Role) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Role) => context.buildRecordURL(AdminSectionName.ROLES, row.id) ?? sectionUrls.overviewUrl,
        };
    },
});
</script>
<template>
    <ARolesView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="role"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </ARolesView>
</template>
