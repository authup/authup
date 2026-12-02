<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
// Upstream: tada5hi/vuecs#1824 (local card until @vuecs/elements ships VCStatCard)
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import { defineComponent } from 'vue';

/** One count on an overview page: a label, the number and a short line, linking to the list behind it. */
export default defineComponent({
    components: { VCLink, VCTimeago },
    props: {
        label: {
            type: String,
            required: true,
        },
        total: {
            type: Number,
            default: undefined,
        },
        subtitle: {
            type: String,
            default: undefined,
        },
        /** Without it the card is not a link. */
        to: {
            type: String,
            default: undefined,
        },
        /** When the subtitle happened, shown after it as a relative time. */
        timestamp: {
            type: String,
            default: undefined,
        },
        ariaLabel: {
            type: String,
            default: undefined,
        },
    },
});
</script>
<template>
    <component
        :is="to ? 'VCLink' : 'div'"
        :to="to"
        :aria-label="ariaLabel"
        class="flex h-full flex-col gap-1 rounded-lg border border-border bg-bg-elevated px-4 py-3 text-fg
            no-underline transition-colors"
        :class="to ? 'hover:border-primary-500' : undefined"
    >
        <span class="text-xs uppercase tracking-wide text-fg-muted">{{ label }}</span>
        <span
            class="text-2xl font-bold"
            data-count-total
        >{{ typeof total === 'number' ? total : '–' }}</span>
        <span
            v-if="subtitle"
            class="truncate text-xs text-fg-muted"
        >
            <span data-count-subtitle>{{ subtitle }}</span>
            <template v-if="timestamp">
                ·
                <VCTimeago
                    :datetime="timestamp"
                    data-count-timestamp
                />
            </template>
        </span>
    </component>
</template>
