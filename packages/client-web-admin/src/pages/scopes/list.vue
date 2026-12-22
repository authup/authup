<script lang="ts">
import type { Scope } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AScopesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import { AEntityActivity } from '../../stats/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AScopesView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.SCOPES);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.scope.getStats(input);

        return {
            handleDeleted: (entity: Scope) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Scope) => context.buildRecordURL(AdminSectionName.SCOPES, row.id) ?? sectionUrls.overviewUrl,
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
            <AEntityActivity
                type="scope"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </AScopesView>
</template>
