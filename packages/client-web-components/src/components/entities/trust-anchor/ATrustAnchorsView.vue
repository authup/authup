<script setup lang="ts">
/** The ATrustAnchors list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
import type { TrustAnchor } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { ATrustAnchors } from './ATrustAnchors.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { VCBadge } from '@vuecs/elements';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterSearch } from '@vuecs/filters';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import { storeToRefs } from 'pinia';
import { computed, useSlots } from 'vue';
import { useEntityCollectionView } from '../../../composables/entity-collection-view/index.ts';
import { buildFilterSearchCondition, composeFilters } from '../../../composables/filter-condition/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';

const FILTER_KEYS = ['q'] as const;

const SORT_KEYS = ['name', 'enabled', 'createdAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies. */
    filter?: ICondition,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: TrustAnchor) => string,
    /** Hide the delete action, whatever the actor may do. */
    readOnly?: boolean,
    placement?: FilterLayoutPlacement,
}>(), {
    filter: undefined,
    recordTo: undefined,
    readOnly: false,
    placement: 'none',
});

const emit = defineEmits<{
    deleted: [entity: TrustAnchor],
    failed: [error: Error],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<TrustAnchor>) => VNode[],
}>();

const slots = useSlots();

const store = injectStore();
const { realmManagementId } = storeToRefs(store);

const view = useEntityCollectionView({
    filters: FILTER_KEYS,
    sort: { allowed: SORT_KEYS, multiple: true },
    // a body the embedder draws offers no presentation to switch between
    presentations: slots.body ? ['table'] : ['table', 'grid'],
});

const searchEntityNames = useEntityNameSearch();

const query = computed(() => defineQuery<TrustAnchor>({
    filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
        props.filter,
        buildFilterSearchCondition({
            type: EntityType.TRUST_ANCHOR,
            text: view.filter.values.value.q,
            field: '',
            fields: [],
            names: searchEntityNames,
        }),
    ]),
    sorts: view.sorts.value,
}));

const canUpdate = usePermissionCheck({ name: PermissionName.KEY_UPDATE });
const canDelete = usePermissionCheck({ name: PermissionName.KEY_DELETE });

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ENABLED },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVE },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.INACTIVE },
]);

const columns = computed<TableColumn<TrustAnchor>[]>(() => withSortableColumns([
    {
        key: 'name',
        label: translations.name,
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    {
        key: 'enabled',
        label: translations.enabled,
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'createdAt',
        label: translations.createdAt,
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'options',
        label: '',
        cellClass: 'text-center',
    },
], SORT_KEYS));

const handleDeleted = (entity: TrustAnchor) => emit('deleted', entity);
const handleFailed = (e: Error) => emit('failed', e);
const { set } = view.filter;
const { values } = view.filter;
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter"
        :component="ATrustAnchors"
        :query="query"
        :placement="placement"
        @deleted="handleDeleted"
    >
        <template #header>
            <slot name="header" />
            <VCFilterSearch
                :model-value="values.q"
                @update:model-value="set({ q: $event })"
            />
        </template>
        <template #body="page">
            <slot
                v-if="$slots.body"
                name="body"
                v-bind="page"
                :view="view"
            />
            <AEntityGrid
                v-else-if="view.presentation.value === 'grid'"
                :view="view"
                :page="page"
                :columns="columns"
            >
                <template #item="{ row, deleted }">
                    <AEntityCard :title="row.name">
                        <template #aside>
                            <VCBadge
                                :color="row.enabled ? 'success' : 'neutral'"
                                variant="soft"
                            >
                                {{ row.enabled ? translations.active : translations.inactive }}
                            </VCBadge>
                        </template>
                        <dt>{{ translations.createdAt }}</dt>
                        <dd><VCTimeago :datetime="row.createdAt" /></dd>
                        <template #actions>
                            <VCButton
                                v-if="recordTo"
                                :as="VCLink"
                                :to="canUpdate ? recordTo(row) : undefined"
                                :aria-label="translations.details"
                                :title="translations.details"
                                size="sm"
                                color="primary"
                                variant="outline"
                                :disabled="!canUpdate"
                            >
                                <template #leading>
                                    <VCIcon name="fa6-solid:bars" />
                                </template>
                            </VCButton>
                            <AEntityDelete
                                v-if="!readOnly"
                                :entity-id="row.id"
                                entity-type="trustAnchor"
                                :with-text="false"
                                :disabled="!canDelete"
                                @deleted="deleted"
                                @failed="handleFailed"
                            />
                        </template>
                    </AEntityCard>
                </template>
            </AEntityGrid>
            <AEntityTable
                v-else
                :view="view"
                :page="page"
                :columns="columns"
            >
                <template #cell-enabled="{ row }">
                    <span :class="row.enabled ? 'text-success' : 'text-muted'">
                        {{ row.enabled ? translations.active : translations.inactive }}
                    </span>
                </template>
                <template #cell-createdAt="{ row }">
                    <VCTimeago :datetime="row.createdAt" />
                </template>
                <template #cell-options="{ row, deleted }">
                    <VCButton
                        v-if="recordTo"
                        :as="VCLink"
                        :to="canUpdate ? recordTo(row) : undefined"
                        :aria-label="translations.details"
                        :title="translations.details"
                        size="sm"
                        color="primary"
                        variant="outline"
                        class="me-1"
                        :disabled="!canUpdate"
                    >
                        <template #leading>
                            <VCIcon name="fa6-solid:bars" />
                        </template>
                    </VCButton>
                    <AEntityDelete
                        v-if="!readOnly"
                        :entity-id="row.id"
                        entity-type="trustAnchor"
                        :with-text="false"
                        :disabled="!canDelete"
                        @deleted="deleted"
                        @failed="handleFailed"
                    />
                </template>
            </AEntityTable>
        </template>
    </AEntityCollectionView>
</template>
