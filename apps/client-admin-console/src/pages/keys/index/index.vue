<script lang="ts">
import type { Key } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AKeysView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AKeysView,
        EntityActivity,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.key.getStats(input);

        return {
            handleDeleted: (entity: Key) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            loadStats,
            recordTo: (row: Key) => `/keys/${row.id}`,
        };
    },
});
</script>
<template>
    <AKeysView
        :record-to="recordTo"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <EntityActivity
                type="key"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </EntityActivity>
        </template>
    </AKeysView>
</template>
