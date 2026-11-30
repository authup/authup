<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslation } from '@authup/client-web-kit';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { TableSortState } from '@vuecs/table';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { useEventColumns } from '../../composables/event-list.ts';

export default defineComponent({
    components: { VCButton, VCIcon },
    props: {
        data: {
            type: Array as PropType<EventEntity[]>,
            required: true,
        },
        busy: {
            type: Boolean,
            default: false,
        },
        sort: {
            type: Array as PropType<TableSortState>,
            default: () => [],
        },
    },
    emits: ['update:sort'],
    setup(props, { emit }) {
        const { columns, eventLabel } = useEventColumns();
        const details = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.DETAILS,
        });

        const sortState = computed({
            get: () => props.sort,
            set: (value: TableSortState) => emit('update:sort', value),
        });

        const shortenId = (id: string) => (id.length > 8 ? `${id.slice(0, 8)}…` : id);

        return {
            columns,
            details,
            eventLabel,
            shortenId,
            sortState,
            VCLink,
        };
    },
});
</script>
<template>
    <VCTable
        v-model:sort="sortState"
        :data="data"
        must-sort
        :columns="columns"
        :busy="busy"
    >
        <template #cell-name="{ row }">
            <div class="leading-tight">
                {{ eventLabel(row) }}
                <div class="text-xs text-fg-muted">
                    {{ row.scope }}.{{ row.name }}
                </div>
            </div>
        </template>
        <template #cell-ref="{ row }">
            <div
                v-if="row.refType"
                class="leading-tight"
            >
                {{ row.refType }}
                <div
                    v-if="row.refId"
                    class="text-xs text-fg-muted font-mono"
                    :title="row.refId"
                >
                    {{ shortenId(row.refId) }}
                </div>
            </div>
            <span v-else>&ndash;</span>
        </template>
        <template #cell-actor="{ row }">
            <div
                v-if="row.actorName || row.actorId"
                class="leading-tight"
            >
                {{ row.actorName ?? row.actorId }}
                <div
                    v-if="row.actorType"
                    class="text-xs text-fg-muted"
                >
                    {{ row.actorType }}
                </div>
            </div>
            <span v-else>&ndash;</span>
        </template>
        <template #cell-requestIpAddress="{ row }">
            <span v-if="row.requestIpAddress">{{ row.requestIpAddress }}</span>
            <span v-else>&ndash;</span>
        </template>
        <template #cell-createdAt="{ row }">
            <VCTimeago :datetime="row.createdAt" />
        </template>
        <template #cell-options="{ row }">
            <VCButton
                :as="VCLink"
                :to="'/events/'+ row.id"
                :aria-label="details"
                :title="details"
                size="sm"
                color="primary"
                variant="outline"
            >
                <template #leading>
                    <VCIcon name="fa6-solid:bars" />
                </template>
            </VCButton>
        </template>
    </VCTable>
</template>
