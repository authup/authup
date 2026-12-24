<script lang="ts">

import { injectStore } from '@authup/client-web-kit';
import { AClientForm } from '@authup/client-web-components';
import type { Client } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AClientForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.CLIENTS);
        const router = useRouter();

        const handleCreated = (e: Client) => {
            router.push({ path: admin.buildRecordURL(AdminSectionName.CLIENTS, e.id) ?? sectionUrls.overviewUrl });
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        return {
            realmManagementId,
            handleCreated,
            handleFailed,
        };
    },
});
</script>
<template>
    <AClientForm
        :realm-id="realmManagementId"
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
