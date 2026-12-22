<script lang="ts">
import { ARoleForm } from '@authup/client-web-components';
import type { Role } from '@authup/core-kit';
import { ARecordSummaries } from '../../record/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { ARoleForm, ARecordSummaries },
    props: {
        entity: {
            type: Object as PropType<Role>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const handleUpdated = (e: Role) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            section: AdminSectionName.ROLES,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-6">
        <ARecordSummaries
            :section="section"
            :entity-id="entity.id"
        />
        <ARoleForm
            :entity="entity"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
