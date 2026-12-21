<script setup lang="ts">
/** The ARoles list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
import type { Role } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { ARoles } from './ARoles.ts';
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
import {
    VCFilterChoice,
    VCFilterField,
    VCFilterSearch,
    VCFilterSelect,
} from '@vuecs/filters';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import { storeToRefs } from 'pinia';
import { computed, useSlots } from 'vue';
import { useClientOwner } from '../../../composables/client-owner/index.ts';
import { useEntityCollectionView } from '../../../composables/entity-collection-view/index.ts';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterOwnerCondition,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import { readFiledPath } from '../../../composables/path-scope/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';
import APathScopeFilter from '../../entity-collection-view/APathScopeFilter.vue';

const FILTER_KEYS = ['q', 'in', 'builtIn', 'owner'] as const;

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies. */
    filter?: ICondition,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: Role) => string,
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
    deleted: [entity: Role],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<Role>) => VNode[],
}>();

const slots = useSlots();

const store = injectStore();
const { realmManagementId } = storeToRefs(store);

// Gates the folder tree and the request behind it. The folder column is
// ungated, like the `path` relation it reads.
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

    return defineQuery<Role>({
        filters: composeFilters({
            realmId: [realmManagementId.value ?? null, null],
            ...view.pathScope?.filters.value,
        }, [
            props.filter,
            buildFilterSearchCondition({
                type: EntityType.ROLE,
                text: values.q,
                field: values.in,
                fields: FILTER_NAME_SEARCH_FIELDS,
                names: searchEntityNames,
            }),
            buildFilterBooleanCondition('builtIn', values.builtIn),
            buildFilterOwnerCondition(values.owner),
        ]),
        relations: ['path'],
        sorts: view.sorts.value,
    });
});

const owner = useClientOwner({ realmId: realmManagementId });

const canUpdate = usePermissionCheck({ name: PermissionName.ROLE_UPDATE });
const canDelete = usePermissionCheck({ name: PermissionName.ROLE_DELETE });

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PATH },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.UPDATED_AT },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.GLOBAL },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER },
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

const columns = computed<TableColumn<Role>[]>(() => withSortableColumns<Role>([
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
        key: 'builtIn',
        label: translations.builtIn,
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'global',
        label: translations.global,
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    ...owner.columns.value,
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

const handleDeleted = (entity: Role) => emit('deleted', entity);
const ownerOptions = owner.options;
const pathRead = pathReadState.allowed;
const { set } = view.filter;
const { values } = view.filter;
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter"
        :component="ARoles"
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
                                v-if="row.builtIn"
                                color="info"
                                variant="soft"
                            >
                                {{ translations.builtIn }}
                            </VCBadge>
                            <VCBadge
                                v-if="!row.realmId"
                                color="neutral"
                                variant="soft"
                            >
                                {{ translations.global }}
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
                                entity-type="role"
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
                <template #cell-builtIn="{ row }">
                    <VCIcon
                        :name="row.builtIn ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                        :class="row.builtIn ? 'text-success-600' : 'text-error-600'"
                    />
                </template>
                <template #cell-global="{ row }">
                    <VCIcon
                        :name="!row.realmId ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                        :class="!row.realmId ? 'text-success-600' : 'text-error-600'"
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
                        entity-type="role"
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
            <VCFilterField :label="translations.filterOrigin">
                <VCFilterChoice
                    v-bind="view.filter.bind('builtIn')"
                    :options="originOptions"
                    :label="translations.filterOrigin"
                />
            </VCFilterField>
            <VCFilterField :label="translations.filterOwner">
                <VCFilterSelect
                    v-bind="view.filter.bind('owner')"
                    :options="ownerOptions"
                    :label="translations.filterOwner"
                />
            </VCFilterField>
        </template>
    </AEntityCollectionView>
</template>
