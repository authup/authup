<script lang="ts">
import { APathForm } from '@authup/client-web-components';
import type { Path } from '@authup/core-kit';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { injectAdminContext } from '../../context/index.ts';
import { useSectionURLs } from '../../composables/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { APathForm },
    // `created` is not re-emitted: the page navigates to the new folder
    // instead, so the only event a parent can act on is the failure
    emits: ['failed'],
    setup(_props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.PATHS);
        const router = useRouter();

        const handleCreated = (e: Path) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.PATHS, e.id) ?? sectionUrls.overviewUrl });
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
    <APathForm
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
