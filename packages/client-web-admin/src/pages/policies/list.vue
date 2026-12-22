<script lang="ts">
import type { Policy } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, APoliciesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        APoliciesView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.POLICIES);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.policy.getStats(input);

        return {
            handleDeleted: (entity: Policy) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Policy) => context.buildRecordURL(AdminSectionName.POLICIES, row.id) ?? sectionUrls.overviewUrl,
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
