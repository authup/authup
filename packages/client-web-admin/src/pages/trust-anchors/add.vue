<script lang="ts">
import { injectStore } from '@authup/client-web-kit';
import { ATrustAnchorForm } from '@authup/client-web-components';
import type { TrustAnchor } from '@authup/core-kit';
import { storeToRefs } from 'pinia';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { injectAdminContext } from '../../context/index.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { ATrustAnchorForm },
    emits: ['failed'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.TRUST_ANCHORS);
        const router = useRouter();

        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        const handleCreated = (entity: TrustAnchor) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.TRUST_ANCHORS, entity.id) ?? sectionUrls.overviewUrl });
        };

        return {
            realmManagementId,
            handleCreated,
            handleFailed: (e: Error) => emit('failed', e),
        };
    },
});
</script>

<template>
    <ATrustAnchorForm
        :realm-id="realmManagementId"
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
