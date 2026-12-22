<script lang="ts">

import type { Client } from '@authup/core-kit';
import { AClientForm } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import { ARecordSummaries } from '../../record/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: {
        AClientForm,
        ARecordSummaries,
    },
    props: {
        entity: {
            type: Object as PropType<Client>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const handleUpdated = (e: Client) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            section: AdminSectionName.CLIENTS,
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
        <AClientForm
            :entity="entity"
            :realm-id="entity.realmId"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
