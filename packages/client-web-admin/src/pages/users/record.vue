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
            .user
            .getOne(id, { fields: ['+email', '+attributes'], relations: ['path'] })
            .then((response) => response.data);

        return {
            section: AdminSectionName.USERS,
            type: EntityType.USER,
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
