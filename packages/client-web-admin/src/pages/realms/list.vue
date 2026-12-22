<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { injectHTTPClient } from '@authup/client-web-kit';
import { AEntityCollectionPresentationSwitch, ARealmsView } from '@authup/client-web-components';
import { defineComponent } from 'vue';
import { useSectionURLs } from '../../composables/index.ts';
import type { EntityStatsLoadFn } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import { AEntityActivity } from '../../stats/index.ts';

export default defineComponent({
    components: {
        AEntityCollectionPresentationSwitch,
        ARealmsView,
        AEntityActivity,
    },
    emits: ['deleted'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.REALMS);
        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.realm.getStats(input);

        return {
            handleDeleted: (entity: Realm) => emit('deleted', entity),
            loadStats,
            recordTo: (row: Realm) => context.buildRecordURL(AdminSectionName.REALMS, row.id) ?? sectionUrls.overviewUrl,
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
