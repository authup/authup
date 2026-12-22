<script lang="ts">
import type { TrustAnchor } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ATrustAnchorsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ATrustAnchorsView,
        AEntityActivity,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.trustAnchor.getStats(input);

        return {
            handleDeleted: (entity: TrustAnchor) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: TrustAnchor) => `/trust-anchors/${row.id}`,
        };
    },
});
</script>
<template>
    <ATrustAnchorsView
        :record-to="recordTo"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <AEntityActivity
                type="trustAnchor"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </ATrustAnchorsView>
</template>
