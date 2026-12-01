<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { ARealmDataView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';

export default defineComponent({
    components: {
        ARealmDataView,
        EntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.realm.getStats(input);

        return {
            handleDeleted: (entity: Realm) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Realm) => `/realms/${row.id}`,
        };
    },
});
</script>
<template>
    <ARealmDataView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <EntityActivity
                type="realm"
                :load="loadStats"
                :realm-scoped="false"
            />
        </template>
    </ARealmDataView>
</template>
