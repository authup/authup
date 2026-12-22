<script lang="ts">

import { AIdentityProviderForm } from '@authup/client-web-components';
import type { IdentityProvider } from '@authup/core-kit';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import { ARecordSummaries } from '../../record/index.ts';
import { AdminSectionName } from '../../sections/name.ts';

export default defineComponent({
    components: { AIdentityProviderForm, ARecordSummaries },
    props: {
        entity: {
            type: Object as PropType<IdentityProvider>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const handleUpdated = (e: IdentityProvider) => {
            emit('updated', e);
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        return {
            handleUpdated,
            handleFailed,
            section: AdminSectionName.IDENTITY_PROVIDERS,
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
        <AIdentityProviderForm
            :entity="entity"
            :realm-id="entity.realmId"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
