<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Session } from '@authup/core-kit';
import { ASessionDetails } from '@authup/client-web-components';
import { AdminSectionName } from '@authup/client-web-admin';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import RecordSummaries from '../../../components/record/RecordSummaries.vue';

/** A session's Overview: its tokens and activity at a glance, then who, how and how long. */
export default defineComponent({
    components: { ASessionDetails, RecordSummaries },
    props: {
        entity: {
            type: Object as PropType<Session>,
            required: true,
        },
    },
    setup() {
        return { section: AdminSectionName.SESSIONS };
    },
});
</script>
<template>
    <div class="flex flex-col gap-6">
        <RecordSummaries
            :section="section"
            :entity-id="entity.id"
        />
        <ASessionDetails :entity="entity" />
    </div>
</template>
