<script lang="ts">
import { defineComponent, ref } from 'vue';
import { useRouter } from 'vue-router';
import { APolicyForm, APolicyTypePicker } from '@authup/client-web-components';
import type { Policy } from '@authup/core-kit';
import { useSectionURLs } from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        APolicyForm,
        APolicyTypePicker,
    },
    emits: ['failed'],
    setup(props, { emit }) {
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.POLICIES);
        const router = useRouter();

        // Policies are administered under the permission domain, so the create
        // gate is PERMISSION_CREATE rather than a POLICY_* permission.
        const type = ref<string | null>(null);
        const handlePicked = (value: string) => {
            type.value = value;
        };

        const handleCreated = (e: Policy) => {
            router.push({ path: context.buildRecordURL(AdminSectionName.POLICIES, e.id) ?? sectionUrls.overviewUrl });
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleCreated,
            handleFailed,
            handlePicked,
            type,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-2">
        <APolicyTypePicker @pick="handlePicked" />

        <template v-if="type">
            <APolicyForm
                :type="type"
                @failed="handleFailed"
                @created="handleCreated"
            />
        </template>
    </div>
</template>
