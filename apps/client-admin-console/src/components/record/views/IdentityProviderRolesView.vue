<script lang="ts">
import { AIdentityProviderRoleAssignments, APagination, ASearch } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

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
        entity: {
            type: Object as PropType<{ id: string }>,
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
        :entity-id="entity.id"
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
                :load="props.load"
            />
        </template>
    </AIdentityProviderRoleAssignments>
</template>
