<script lang="ts">

import { AScopeForm } from '@authup/client-web-components';
import type { Scope } from '@authup/core-kit';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';
import { LayoutSection } from '../../../config/layout/index.ts';

export default defineComponent({
    components: { AScopeForm, RecordSummaries },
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
            section: LayoutSection.SCOPES,
        };
    },
});
</script>
<template>
    <div class="flex flex-col gap-6">
        <RecordSummaries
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
