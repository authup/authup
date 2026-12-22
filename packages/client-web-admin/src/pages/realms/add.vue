<script lang="ts">

import { ARealmForm } from '@authup/client-web-components';
import type { Realm } from '@authup/core-kit';
import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { ARealmForm },
    emits: ['failed', 'created'],
    setup(props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.REALMS);
        const router = useRouter();

        const handleCreated = (e: Realm) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.REALMS, e.id) ?? sectionUrls.overviewUrl });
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
    <ARealmForm
        @created="handleCreated"
        @failed="handleFailed"
    />
</template>
