<script setup lang="ts">
/** The AUsers list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
import type { User } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { AUsers } from './AUsers.ts';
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
import { VCFilterChoice, VCFilterField, VCFilterSearch } from '@vuecs/filters';
import { VCFormDateRange } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import { storeToRefs } from 'pinia';
import { computed, useSlots } from 'vue';
import { useEntityCollectionView } from '../../../composables/entity-collection-view/index.ts';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterDateConditions,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import { readFiledPath } from '../../../composables/path-scope/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';
import APathScopeFilter from '../../entity-collection-view/APathScopeFilter.vue';
import { useDateRangeFilter } from '../../entity-collection-view/date-range.ts';

const FILTER_KEYS = ['q', 'in', 'active', 'from', 'to'] as const;

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies, e.g. one user's group. */
    filter?: ICondition,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: User) => string,
    /** Hide the delete action, whatever the actor may do. */
    readOnly?: boolean,
    placement?: FilterLayoutPlacement,
}>(), {
    filter: undefined,
    recordTo: undefined,
    readOnly: false,
    placement: 'right',
});

const emit = defineEmits<{
    deleted: [entity: User],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<User>) => VNode[],
}>();

const slots = useSlots();

const store = injectStore();
const { realmManagementId } = storeToRefs(store);

// The folder COLUMN is ungated: the `path` relation is deliberately
// ungated server-side (a folder row is organizational metadata, so a
// reader of the row may see where it is filed). What PATH_READ gates
// is the folder tree and the request behind it.
const pathReadState = usePermissionCheckState({ name: PermissionName.PATH_READ });

const view = useEntityCollectionView({
    filters: FILTER_KEYS,
    sort: { allowed: SORT_KEYS, multiple: true },
    // a body the embedder draws offers no presentation to switch between
    presentations: slots.body ? ['table'] : ['table', 'grid'],
    pathScope: {
        realmId: realmManagementId,
        enabled: pathReadState.allowed,
        settled: pathReadState.settled,
    },
});

const searchEntityNames = useEntityNameSearch();

const query = computed(() => {
    const values = view.filter.values.value;

    return defineQuery<User>({
        filters: composeFilters({
            realmId: [realmManagementId.value ?? null, null],
            ...view.pathScope?.filters.value,
        }, [
            props.filter,
            buildFilterSearchCondition({
                type: EntityType.USER,
                text: values.q,
                field: values.in,
                fields: FILTER_NAME_SEARCH_FIELDS,
                names: searchEntityNames,
            }),
            buildFilterBooleanCondition('active', values.active),
            ...buildFilterDateConditions('createdAt', values.from, values.to),
        ]),
        relations: ['path'],
        sorts: view.sorts.value,
    });
});

const date = useDateRangeFilter(view.filter);

const canUpdate = usePermissionCheck({ name: PermissionName.USER_UPDATE });
const canDelete = usePermissionCheck({ name: PermissionName.USER_DELETE });

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PATH },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.STATUS },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.UPDATED_AT },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVE },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.INACTIVE },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
]);

const searchFields = computed<FormOption[]>(() => [
    { value: 'name', label: translations.name },
    { value: 'displayName', label: translations.displayName },
]);

const activeOptions = computed<FormOption[]>(() => [
    { value: 'true', label: translations.active },
    { value: 'false', label: translations.inactive },
]);

const columns = computed<TableColumn<User>[]>(() => withSortableColumns([
    {
        key: 'name',
        label: translations.name,
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    {
        key: 'path',
        label: translations.path,
        headerClass: 'text-left',
        cellClass: 'text-left',
        accessor: readFiledPath,
    },
    {
        key: 'createdAt',
        label: translations.createdAt,
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'updatedAt',
        label: translations.updatedAt,
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'options',
        label: '',
        cellClass: 'text-center',
    },
], SORT_KEYS));

const pathRead = pathReadState.allowed;
const { values } = view.filter;
const { set } = view.filter;
const handleDeleted = (entity: User) => emit('deleted', entity);
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter"
        :component="AUsers"
        :query="query"
        :placement="placement"
        @deleted="handleDeleted"
    >
        <template #header>
            <slot name="header" />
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
                    <AEntityCard
                        :title="row.displayName || row.name"
                        :subtitle="row.displayName ? row.name : undefined"
                    >
                        <template #aside>
                            <VCBadge
                                :color="row.active ? 'success' : 'neutral'"
                                variant="soft"
                            >
                                {{ row.active ? translations.active : translations.inactive }}
                            </VCBadge>
                        </template>
                        <dt>{{ translations.path }}</dt>
                        <dd>{{ readFiledPath(row) ?? '-' }}</dd>
                        <dt>{{ translations.createdAt }}</dt>
                        <dd><VCTimeago :datetime="row.createdAt" /></dd>
                        <dt>{{ translations.updatedAt }}</dt>
                        <dd><VCTimeago :datetime="row.updatedAt" /></dd>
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
                                entity-type="user"
                                :with-text="false"
                                :disabled="!canDelete"
                                @deleted="deleted"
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
                <template #cell-createdAt="{ row }">
                    <VCTimeago :datetime="row.createdAt" />
                </template>
                <template #cell-updatedAt="{ row }">
                    <VCTimeago :datetime="row.updatedAt" />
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
                        entity-type="user"
                        :with-text="false"
                        :disabled="!canDelete"
                        @deleted="deleted"
                    />
                </template>
            </AEntityTable>
        </template>
        <template #filters>
            <VCFilterSearch
                :model-value="values.q"
                :field="values.in"
                :fields="searchFields"
                @update:model-value="set({ q: $event })"
                @update:field="set({ in: $event })"
            />
            <APathScopeFilter
                v-if="pathRead && view.pathScope"
                :scope="view.pathScope"
            />
            <VCFilterField :label="translations.status">
                <VCFilterChoice
                    v-bind="view.filter.bind('active')"
                    :options="activeOptions"
                    :label="translations.status"
                />
            </VCFilterField>
            <VCFilterField :label="translations.createdAt">
                <VCFormDateRange
                    v-model="date.range.value"
                    :presets="date.presets.value"
                    :from-label="date.labels.from"
                    :to-label="date.labels.to"
                    :presets-label="date.labels.presets"
                />
            </VCFilterField>
        </template>
    </AEntityCollectionView>
</template>
