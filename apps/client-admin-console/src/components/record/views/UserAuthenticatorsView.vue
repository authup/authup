<script lang="ts">
import type { User } from '@authup/core-kit';
import { AUserAuthenticators } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

/** Binds the record view registry's `entity` to the package component's `userId`. */
export default defineComponent({
    components: { AUserAuthenticators },
    props: {
        entity: {
            type: Object as PropType<User>,
            required: true,
        },
    },
    emits: ['failed'],
    setup(props, { emit }) {
        return {
            userId: props.entity.id,
            handleFailed: (e: Error) => emit('failed', e),
        };
    },
});
</script>
<template>
    <div>
        <AUserAuthenticators
            :user-id="userId"
            @failed="handleFailed"
        />
    </div>
</template>
