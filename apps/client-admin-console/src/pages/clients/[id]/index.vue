<script lang="ts">

import type { Client } from '@authup/core-kit';
import { AClientForm } from '@authup/client-web-components';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import ClientUrlGenerator from '../../../components/record/ClientUrlGenerator.vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';
import { LayoutSection } from '../../../config/layout/index.ts';

export default defineComponent({
    components: {
        AClientForm,
        ClientUrlGenerator,
        RecordSummaries,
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
            section: LayoutSection.CLIENTS,
        };
    },
});
</script>
<template>
    <div class="grid gap-6 lg:grid-cols-3">
        <div class="lg:col-span-2">
            <AClientForm
                :entity="entity"
                :realm-id="entity.realmId"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
            <div class="mt-6">
                <ClientUrlGenerator :entity="entity" />
            </div>
        </div>
        <RecordSummaries
            :section="section"
            :entity-id="entity.id"
        />
    </div>
</template>
