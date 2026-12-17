<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { injectHTTPClient, useEntityNameTranslator } from '@authup/client-web-kit';
import { VCStatCard } from '@vuecs/elements';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    onMounted,
    ref,
    watch,
} from 'vue';
import type { RecordSummaryLoader, RecordViewSummary } from '../../core/index.ts';

/**
 * A card with the total of one of a record's views, and its newest event or
 * first rows. It checks no permission: render it only for a view the actor
 * may read.
 */
export default defineComponent({
    components: { VCStatCard, VCTimeago },
    props: {
        /** The card title, already translated. */
        label: {
            type: String,
            required: true,
        },
        entityId: {
            type: String,
            required: true,
        },
        /** Reads the summary, e.g. `summarizeUserSessions`. */
        load: {
            type: Function as PropType<RecordSummaryLoader>,
            required: true,
        },
        /** Links the card to the view; a plain card without it. */
        to: {
            type: String,
            default: undefined,
        },
    },
    setup(props) {
        const client = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();

        // Undefined until read: a total of 0 before the load would be a claim.
        const summary = ref<RecordViewSummary | undefined>(undefined);

        // Latest wins: a slow read never replaces that of a newer record.
        let generation = 0;

        // Best-effort: a failed read leaves the placeholder and says nothing.
        const read = async () => {
            const current = ++generation;

            summary.value = undefined;

            try {
                const response = await props.load(client, props.entityId, { translateEntityName });

                if (current === generation) {
                    summary.value = response;
                }
            } catch {
                // the placeholder stays
            }
        };

        onMounted(read);
        watch([() => props.entityId, () => props.load], read);

        const subtitle = computed(() => {
            if (!summary.value) {
                return undefined;
            }

            return summary.value.latest?.label ||
                summary.value.items.map((item) => item.label).join(', ') ||
                undefined;
        });

        return {
            subtitle,
            summary,
            VCLink,
        };
    },
});
</script>
<template>
    <VCStatCard
        :as="to ? VCLink : 'div'"
        :to="to"
        :label="label"
        :value="summary?.total"
        :subtitle="subtitle"
    >
        <template #value="{ value, placeholder }">
            <span data-count-total>{{ value ?? placeholder }}</span>
        </template>
        <template #subtitle="{ subtitle: text }">
            <span
                v-if="text"
                data-count-subtitle
            >{{ text }}</span>
        </template>
        <template #timestamp>
            <VCTimeago
                v-if="summary?.latest?.at"
                :datetime="summary.latest.at"
                data-count-timestamp
            />
        </template>
    </VCStatCard>
</template>
