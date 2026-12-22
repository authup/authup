<script lang="ts">
import { injectStore } from '@authup/client-web-kit';
import { AIdentityProviderForm } from '@authup/client-web-components';
import type { IdentityProvider } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AIdentityProviderForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.IDENTITY_PROVIDERS);
        const router = useRouter();

        const handleCreated = (e: IdentityProvider) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.IDENTITY_PROVIDERS, e.id) ?? sectionUrls.overviewUrl });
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
    <div>
        <AIdentityProviderForm
            :realm-id="realmManagementId"
            @created="handleCreated"
            @failed="handleFailed"
        />
    </div>
</template>
