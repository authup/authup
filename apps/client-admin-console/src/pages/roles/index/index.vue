<script lang="ts">
import type { Role } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { ARolesView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        ARolesView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.role.getStats(input);

        return {
            handleDeleted: (entity: Role) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Role) => `/roles/${row.id}`,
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
            <EntityActivity
                type="role"
                :load="loadStats"
            />
        </template>
    </ARolesView>
</template>
