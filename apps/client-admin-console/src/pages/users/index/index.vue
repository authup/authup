<script lang="ts">
import type { User } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, AUsersView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { AEntityActivity } from '@authup/client-web-admin';
import type { EntityStatsLoadFn } from '@authup/client-web-admin';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        AUsersView,
        AEntityActivity,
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
    <AUsersView
        :record-to="recordTo"
        @deleted="handleDeleted"
    >
        <template #header>
            <AEntityActivity
                type="user"
                :load="loadStats"
            >
                <template #aside>
                    <AEntityCollectionPresentationSwitch />
                </template>
            </AEntityActivity>
        </template>
    </AUsersView>
</template>
