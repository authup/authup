<script lang="ts">
import { APermissionForm } from '@authup/client-web-components';
import type { Permission } from '@authup/core-kit';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { APermissionForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.PERMISSIONS);
        const router = useRouter();

        const handleCreated = (e: Permission) => {
            router.push({ path: admin.buildRecordURL(AdminSectionName.PERMISSIONS, e.id) ?? sectionUrls.overviewUrl });
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleCreated,
            handleFailed,
        };
    },
});
</script>
<template>
    <APermissionForm
        @failed="handleFailed"
        @created="handleCreated"
    />
</template>
