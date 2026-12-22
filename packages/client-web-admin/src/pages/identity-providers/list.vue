<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AIdentityProvidersView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import { AEntityActivity } from '../../stats/index.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AIdentityProvidersView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.IDENTITY_PROVIDERS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.identityProvider.getStats(input);

        return {
            handleDeleted: (entity: IdentityProvider) => emit('deleted', entity),
            loadStats,
            recordTo: (row: IdentityProvider) => context.buildRecordURL(AdminSectionName.IDENTITY_PROVIDERS, row.id) ?? sectionUrls.overviewUrl,
        };
    },
});
</script>
<template>
    <AIdentityProvidersView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="identityProvider"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </AIdentityProvidersView>
</template>
