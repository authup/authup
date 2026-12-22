<script lang="ts">
import { injectStore } from '@authup/client-web-kit';
import { ARoleForm } from '@authup/client-web-components';
import type { Role } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { ARoleForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.ROLES);
        const router = useRouter();

        const handleCreated = (e: Role) => {
            router.push({ path: admin.buildRecordURL(AdminSectionName.ROLES, e.id) ?? sectionUrls.overviewUrl });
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
    <ARoleForm
        :realm-id="realmManagementId"
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
