<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AIdentityProvidersView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AIdentityProvidersView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.identityProvider.getStats(input);

        return {
            handleDeleted: (entity: IdentityProvider) => emit('deleted', entity),
            loadStats,
            recordTo: (row: IdentityProvider) => `/identity-providers/${row.id}`,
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
            <EntityActivity
                type="identityProvider"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </EntityActivity>
        </template>
    </AIdentityProvidersView>
</template>
