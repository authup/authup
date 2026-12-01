<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AIdentityProviderDataView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AIdentityProviderDataView,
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
    <AIdentityProviderDataView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <EntityActivity
                type="identityProvider"
                :load="loadStats"
            />
        </template>
    </AIdentityProviderDataView>
</template>
