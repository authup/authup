<script lang="ts">
import { injectStore } from '@authup/client-web-kit';
import { AScopeForm } from '@authup/client-web-components';
import type { Scope } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AScopeForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.SCOPES);
        const router = useRouter();

        const handleCreated = (e: Scope) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.SCOPES, e.id) ?? sectionUrls.overviewUrl });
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
    <AScopeForm
        :realm-id="realmManagementId"
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
