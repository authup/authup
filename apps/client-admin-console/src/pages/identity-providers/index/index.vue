<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AIdentityProvidersView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AIdentityProvidersView,
        AEntityActivity,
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
