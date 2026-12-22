<script lang="ts">
import { injectStore } from '@authup/client-web-kit';
import { AUserForm } from '@authup/client-web-components';
import type { User } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AUserForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.USERS);
        const router = useRouter();

        const handleCreated = (e: User) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.USERS, e.id) ?? sectionUrls.overviewUrl });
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
    <AUserForm
        :realm-id="realmManagementId"
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
