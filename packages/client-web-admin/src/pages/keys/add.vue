<script lang="ts">
import { injectStore } from '@authup/client-web-kit';
import { AKeyForm } from '@authup/client-web-components';
import type { Key } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { injectAdmin } from '../../admin/inject.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AKeyForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.KEYS);
        const router = useRouter();

        const handleCreated = (e: Key) => {
            router.push({ path: admin.buildRecordURL(AdminSectionName.KEYS, e.id) ?? sectionUrls.overviewUrl });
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
    <AKeyForm
        :realm-id="realmManagementId"
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
