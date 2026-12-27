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
            .trustAnchor
            .getOne(id)
            .then((response) => response.data);

        return {
            section: AdminSectionName.TRUST_ANCHORS,
            type: EntityType.TRUST_ANCHOR,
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
        back
        hide-lone-overview
    />
</template>
