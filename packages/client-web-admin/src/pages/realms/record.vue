<script lang="ts">
import { injectHTTPClient } from '@authup/client-web-kit';
import type { RealmEndpoints } from '@authup/core-http-kit';
import type { Realm } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { defineComponent, reactive } from 'vue';
import { useAdminErrorToast } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import RecordShell from '../RecordShell.vue';
import type { ShellRecord, ShellRecordLoadFn } from '../types.ts';

export default defineComponent({
    components: { RecordShell },
    setup() {
        const httpClient = injectHTTPClient();
        const errorToast = useAdminErrorToast();

        const pageProps = reactive<{ endpoints: RealmEndpoints | null }>({ endpoints: null });
        let realm : Pick<Realm, 'id' | 'name'> | undefined;

        const load : ShellRecordLoadFn = async (id) => {
            const { data, meta } = await httpClient.realm.getOne(id);

            pageProps.endpoints = meta.endpoints;
            realm = { id: data.id, name: data.name };

            return data;
        };

        // A rename moves the issuer, and the update response carries no meta,
        // so the endpoints are re-read from the record.
        const handleUpdated = async ({ name }: Partial<ShellRecord>) => {
            if (!realm || !name || name === realm.name) {
                return;
            }

            realm.name = name;

            try {
                const { meta } = await httpClient.realm.getOne(realm.id);

                pageProps.endpoints = meta.endpoints;
            } catch (e) {
                await errorToast.show(e);
            }
        };

        return {
            section: AdminSectionName.REALMS,
            type: EntityType.REALM,
            handleUpdated,
            load,
            pageProps,
        };
    },
});
</script>
<template>
    <RecordShell
        :section="section"
        :type="type"
        :load="load"
        :page-props="pageProps"
        back
        @updated="handleUpdated"
    />
</template>
