<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { defineComponent } from 'vue';
import { APagination } from '../../utility/pagination/index.ts';
import { ASearch } from '../../utility/search/index.ts';
import AIdentityProviderRoleAssignments from './AIdentityProviderRoleAssignments.vue';

/**
 * The role mappings of an identity provider. Not the generic assigned view:
 * a mapping carries a claim condition (`name`, `value`, `valueIsRegex`),
 * and a mapping without one grants its role to every federated user.
 */
export default defineComponent({
    components: {
        AIdentityProviderRoleAssignments,
        APagination,
        ASearch,
    },
    props: {
        providerId: {
            type: String,
            required: true,
        },
    },
    emits: ['failed'],
    setup(_props, { emit }) {
        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return { handleFailed };
    },
});
</script>
<template>
    <AIdentityProviderRoleAssignments
        :entity-id="providerId"
        @failed="handleFailed"
    >
        <template #header="props">
            <ASearch
                :load="props.load"
                :meta="props.meta"
            />
        </template>
        <template #footer="props">
            <APagination
                :busy="props.busy"
                :meta="props.meta"
                clamp-page
                :load="props.load"
            />
        </template>
    </AIdentityProviderRoleAssignments>
</template>
