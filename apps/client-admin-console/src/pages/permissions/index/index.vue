<script lang="ts">
import type { Permission } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, APermissionsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        APermissionsView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.permission.getStats(input);

        return {
            handleDeleted: (entity: Permission) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Permission) => `/permissions/${row.id}`,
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
            <EntityActivity
                type="permission"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </EntityActivity>
        </template>
    </APermissionsView>
</template>
