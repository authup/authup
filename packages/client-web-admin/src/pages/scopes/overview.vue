<script lang="ts">
import { AScopeForm } from '@authup/client-web-components';
import type { Scope } from '@authup/core-kit';
import { ARecordSummaries } from '../../record/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';

export default defineComponent({
    components: { AScopeForm, ARecordSummaries },
    props: {
        entity: {
            type: Object as PropType<Scope>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const handleUpdated = (e: Scope) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            section: AdminSectionName.SCOPES,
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
        <AScopeForm
            :entity="entity"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
