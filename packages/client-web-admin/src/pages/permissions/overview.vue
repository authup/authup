<script lang="ts">
import { APermissionForm } from '@authup/client-web-components';
import type { Permission } from '@authup/core-kit';
import { ARecordSummaries } from '../../record/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { APermissionForm, ARecordSummaries },
    props: {
        entity: {
            type: Object as PropType<Permission>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const handleUpdated = (e: Permission) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            section: AdminSectionName.PERMISSIONS,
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
        <APermissionForm
            :entity="entity"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
