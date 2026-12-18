<script lang="ts">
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
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { useClientOwner } from '../../../composables/client-owner/index.ts';
import { useEntityDataView } from '../../../composables/data-view/index.ts';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterOwnerCondition,
    buildFilterSearchCondition,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import { readFiledPath } from '../../../composables/path-scope/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';
import APathScopeFilter from '../../data-view/APathScopeFilter.vue';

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

/** The APolicies list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
        APathScopeFilter,
        VCButton,
        VCFilterChoice,
        VCFilterField,
        VCFilterSearch,
        VCFilterSelect,
        VCFormCheckbox,
        VCIcon,
        VCTimeago,
    },
    props: {
        /** A condition the view always applies. */
        filter: {
            type: Object as PropType<ICondition>,
            default: undefined,
        },
        /** The details link of a row; without it the row has none. */
        recordTo: {
            type: Function as PropType<(row: Policy) => string>,
            default: undefined,
        },
        /** Hide the delete action, whatever the actor may do. */
        readOnly: {
            type: Boolean,
            default: false,
        },
        placement: {
            type: String as PropType<FilterLayoutPlacement>,
            default: 'right',
        },
    },
    emits: ['deleted'],
    setup(props, { emit }) {
        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);

        // Gates the folder tree and the request behind it. The folder column is
        // ungated, like the `path` relation it reads.
        const pathRead = usePermissionCheckState({ name: PermissionName.PATH_READ });

        const view = useEntityDataView({
            filters: FILTER_SCHEMA,
            sort: { allowed: SORT_KEYS, multiple: true },
            pathScope: {
                realmId: realmManagementId,
                enabled: pathRead.allowed,
                settled: pathRead.settled,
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

        return {
            APolicies,
            VCLink,
            canDelete,
            canUpdate,
            columns,
            displayName,
            handleDeleted: (entity: Policy) => emit('deleted', entity),
            originOptions,
            ownerOptions: owner.options,
            pathRead: pathRead.allowed,
            query,
            searchFields,
            set: view.filter.set,
            topLevelOnly,
            translations,
            typeOptions,
            values: view.filter.values,
            view,
        };
    },
});
</script>
<template>
    <AEntityDataView
        :view="view"
        :realtime="!filter"
        :component="APolicies"
        :query="query"
        :columns="columns"
        :placement="placement"
        @deleted="handleDeleted"
    >
        <template #header>
            <slot name="header" />
        </template>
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
    </AEntityDataView>
</template>
