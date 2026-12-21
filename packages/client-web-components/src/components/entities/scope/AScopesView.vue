<script setup lang="ts">
/** The AScopes list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
import type { Scope } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { AScopes } from './AScopes.ts';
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
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';

const FILTER_KEYS = ['q', 'in', 'builtIn'] as const;

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies. */
    filter?: ICondition,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: Scope) => string,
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
    deleted: [entity: Scope],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<Scope>) => VNode[],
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

const query = computed(() => {
    const values = view.filter.values.value;

    return defineQuery<Scope>({
        filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
            props.filter,
            buildFilterSearchCondition({
                type: EntityType.SCOPE,
                text: values.q,
                field: values.in,
                fields: FILTER_NAME_SEARCH_FIELDS,
                names: searchEntityNames,
            }),
            buildFilterBooleanCondition('builtIn', values.builtIn),
        ]),
        sorts: view.sorts.value,
    });
});

const canUpdate = usePermissionCheck({ name: PermissionName.SCOPE_UPDATE });
const canDelete = usePermissionCheck({ name: PermissionName.SCOPE_DELETE });

const translateEntityName = useEntityNameTranslator();
const displayName = (row: Scope) => translateEntityName(EntityType.SCOPE, row);

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.UPDATED_AT },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
]);

const searchFields = computed<FormOption[]>(() => [
    { value: 'name', label: translations.name },
    { value: 'displayName', label: translations.displayName },
]);

const originOptions = computed<FormOption[]>(() => [
    { value: 'true', label: translations.builtIn },
    { value: 'false', label: translations.filterCustom },
]);

const columns = computed<TableColumn<Scope>[]>(() => withSortableColumns([
    {
        key: 'name',
        label: translations.name,
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    {
        key: 'builtIn',
        label: translations.builtIn,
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

const { values } = view.filter;
const { set } = view.filter;
const handleDeleted = (entity: Scope) => emit('deleted', entity);
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter"
        :component="AScopes"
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
                        :title="displayName(row)"
                        :subtitle="displayName(row) !== row.name ? row.name : undefined"
                    >
                        <template #aside>
                            <VCBadge
                                v-if="row.builtIn"
                                color="info"
                                variant="soft"
                            >
                                {{ translations.builtIn }}
                            </VCBadge>
                        </template>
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
                                entity-type="scope"
                                :with-text="false"
                                :disabled="row.builtIn || !canDelete"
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
                <template #cell-name="{ row }">
                    {{ displayName(row) }}
                    <small
                        v-if="displayName(row) !== row.name"
                        class="block text-fg-muted"
                    >{{ row.name }}</small>
                </template>
                <template #cell-builtIn="{ row }">
                    <VCIcon
                        :name="row.builtIn ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                        :class="row.builtIn ? 'text-success-600' : 'text-error-600'"
                    />
                </template>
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
                        entity-type="scope"
                        :with-text="false"
                        :disabled="row.builtIn || !canDelete"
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
            <VCFilterField :label="translations.filterOrigin">
                <VCFilterChoice
                    v-bind="view.filter.bind('builtIn')"
                    :options="originOptions"
                    :label="translations.filterOrigin"
                />
            </VCFilterField>
        </template>
    </AEntityCollectionView>
</template>
