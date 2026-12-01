<script lang="ts">
import type { User } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AUserDataView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        AUserDataView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.user.getStats(input);

        return {
            handleDeleted: (entity: User) => emit('deleted', entity),
            loadStats,
            recordTo: (row: User) => `/users/${row.id}`,
        };
    },
});
</script>
<template>
    <AUserDataView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <EntityActivity
                type="user"
                :load="loadStats"
            />
        </template>
    </AUserDataView>
</template>
