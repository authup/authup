<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ARealmsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ARealmsView,
        AEntityActivity,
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
    <ARealmsView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="realm"
                :load="loadStats"
                :realm-scoped="false"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </ARealmsView>
</template>
