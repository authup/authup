<script setup lang="ts">
/** The APolicies list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
import { BuiltInPolicyType } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { APolicies } from './APolicies.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { defineQuery, eq } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { VCBadge } from '@vuecs/elements';
import { storeParam } from '@vuecs/core';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import {
    VCFilterChoice,
    VCFilterField,
    VCFilterSearch,
    VCFilterSelect,
} from '@vuecs/filters';
import { VCFormCheckbox } from '@vuecs/forms';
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
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import { readFiledPath } from '../../../composables/path-scope/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';
import APathScopeFilter from '../../entity-collection-view/APathScopeFilter.vue';

// Raw strings except the switch: a value filter keeps rapiq's negation and
// comma-list syntax.
const FILTER_SCHEMA = {
    q: storeParam.string(),
    in: storeParam.string(),
    type: storeParam.string(),
    builtIn: storeParam.string(),
    owner: storeParam.string(),
    top: storeParam.boolean(),
};

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies. */
    filter?: ICondition,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: Policy) => string,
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
    deleted: [entity: Policy],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<Policy>) => VNode[],
}>();

const slots = useSlots();

const store = injectStore();
const { realmManagementId } = storeToRefs(store);

// Gates the folder tree and the request behind it. The folder column is
// ungated, like the `path` relation it reads.
const pathReadState = usePermissionCheckState({ name: PermissionName.PATH_READ });

const view = useEntityCollectionView({
    filters: FILTER_SCHEMA,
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

    return defineQuery<Policy>({
        filters: composeFilters({
            realmId: [realmManagementId.value ?? null, null],
            ...view.pathScope?.filters.value,
        }, [
            props.filter,
            buildFilterSearchCondition({
                type: EntityType.POLICY,
                text: values.q,
                field: values.in,
                fields: FILTER_NAME_SEARCH_FIELDS,
                names: searchEntityNames,
            }),
            buildFilterValueCondition('type', values.type),
            buildFilterBooleanCondition('builtIn', values.builtIn),
            buildFilterOwnerCondition(values.owner),
            values.top ? eq('parentId', null) : undefined,
        ]),
        relations: ['path'],
        sorts: view.sorts.value,
    });
});

const topLevelOnly = computed<boolean>({
    get: () => view.filter.values.value.top === true,
    // off unsets the key rather than storing false
    set: (value) => view.filter.set({ top: value ? true : null }),
});

const owner = useClientOwner({ realmId: realmManagementId });

const canUpdate = usePermissionCheck({ name: PermissionName.PERMISSION_UPDATE });
const canDelete = usePermissionCheck({ name: PermissionName.PERMISSION_DELETE });

const translateEntityName = useEntityNameTranslator();
const displayName = (row: Policy) => translateEntityName(EntityType.POLICY, row);

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_TOP_LEVEL },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PATH },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.TYPE },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
]);

const searchFields = computed<FormOption[]>(() => [
    { value: 'name', label: translations.name },
    { value: 'displayName', label: translations.displayName },
]);

const typeOptions : FormOption[] = Object.values(BuiltInPolicyType)
    .map((value) => ({ value, label: value }));

const originOptions = computed<FormOption[]>(() => [
    { value: 'true', label: translations.builtIn },
    { value: 'false', label: translations.filterCustom },
]);

const columns = computed<TableColumn<Policy>[]>(() => withSortableColumns<Policy>([
    {
        key: 'name',
        label: 'Name',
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
        key: 'type',
        label: 'Type',
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    ...owner.columns.value,
    {
        key: 'createdAt',
        label: 'Created at',
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'updatedAt',
        label: 'Updated at',
        headerClass: 'text-center',
        cellClass: 'text-center',
    },
    {
        key: 'options',
        label: '',
        cellClass: 'text-center',
    },
], SORT_KEYS));

const handleDeleted = (entity: Policy) => emit('deleted', entity);
const ownerOptions = owner.options;
const pathRead = pathReadState.allowed;
const { set } = view.filter;
const { values } = view.filter;
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter"
        :component="APolicies"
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
                                color="neutral"
                                variant="soft"
                            >
                                {{ row.type }}
                            </VCBadge>
                        </template>
                        <dt>{{ translations.path }}</dt>
                        <dd>{{ readFiledPath(row) ?? '-' }}</dd>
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
                                entity-type="policy"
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
                        entity-type="policy"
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
            <APathScopeFilter
                v-if="pathRead && view.pathScope"
                :scope="view.pathScope"
            />
            <VCFilterField :label="translations.type">
                <VCFilterSelect
                    v-bind="view.filter.bind('type')"
                    :options="typeOptions"
                    :label="translations.type"
                />
            </VCFilterField>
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
            <VCFormCheckbox
                v-model="topLevelOnly"
                :label-content="translations.filterTopLevel"
            />
        </template>
    </AEntityCollectionView>
</template>
