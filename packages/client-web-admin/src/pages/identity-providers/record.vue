<script lang="ts">
import { injectHTTPClient } from '@authup/client-web-kit';
import { EntityType } from '@authup/core-kit';
import { defineComponent } from 'vue';
import { AdminSectionName } from '../../sections/name.ts';
import RecordShell from '../RecordShell.vue';
import type { ShellRecordLoadFn } from '../types.ts';

export default defineComponent({
    components: { RecordShell },
    setup() {
        const httpClient = injectHTTPClient();

        const load : ShellRecordLoadFn = (id) => httpClient
            .identityProvider
            .getOne(id)
            .then((response) => response.data);

        return {
            section: AdminSectionName.IDENTITY_PROVIDERS,
            type: EntityType.IDENTITY_PROVIDER,
            load,
        };
    },
});
</script>
<template>
    <RecordShell
        :section="section"
        :type="type"
        :load="load"
    />
</template>
