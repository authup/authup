<script lang="ts">
import type { Permission } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { APermissions } from './APermissions.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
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
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { useEntityDataView } from '../../../composables/data-view/index.ts';
import {
    FILTER_NAME_SEARCH_FIELDS,
    FILTER_OWNER_NONE,
    FILTER_REALM_CURRENT,
    FILTER_REALM_GLOBAL,
    buildFilterBooleanCondition,
    buildFilterOwnerCondition,
    buildFilterRealmCondition,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import { useClientFilterOptions } from '../../../composables/filter-options/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';

const FILTER_KEYS = ['q', 'in', 'builtIn', 'owner', 'realm'] as const;

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

/** The APermissions list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
        VCButton,
        VCFilterChoice,
        VCFilterField,
        VCFilterSearch,
        VCFilterSelect,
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
            type: Function as PropType<(row: Permission) => string>,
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

        const view = useEntityDataView({
            filters: FILTER_KEYS,
            sort: { allowed: SORT_KEYS, multiple: true },
        });

        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const values = view.filter.values.value;
            const realmId = realmManagementId.value ?? null;

            return defineQuery<Permission>({
                filters: composeFilters({ realmId: [realmId, null] }, [
                    props.filter,
                    buildFilterSearchCondition({
                        type: EntityType.PERMISSION,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterBooleanCondition('builtIn', values.builtIn),
                    buildFilterOwnerCondition(values.owner),
                    buildFilterRealmCondition(values.realm, realmId),
                ]),
                sorts: view.sorts.value,
            });
        });

        const canReadClients = usePermissionCheck({ name: PermissionName.CLIENT_READ });
        const clientOptions = useClientFilterOptions({
            realmId: realmManagementId,
            enabled: canReadClients,
        });

        const canUpdate = usePermissionCheck({ name: PermissionName.PERMISSION_UPDATE });
        const canDelete = usePermissionCheck({ name: PermissionName.PERMISSION_DELETE });

        const translateEntityName = useEntityNameTranslator();
        const displayName = (row: Permission) => translateEntityName(EntityType.PERMISSION, row);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER_NONE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_REALM_CURRENT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.GLOBAL },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.REALM,
                count: 1,
            },
        ]);

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const ownerOptions = computed<FormOption[]>(() => [
            { value: FILTER_OWNER_NONE, label: translations.filterOwnerNone },
            ...clientOptions.value,
        ]);

        const realmOptions = computed<FormOption[]>(() => [
            { value: FILTER_REALM_GLOBAL, label: translations.global },
            { value: FILTER_REALM_CURRENT, label: translations.filterRealmCurrent },
        ]);

        const columns : TableColumn<Permission>[] = withSortableColumns([
            {
                key: 'name',
                label: 'Name',
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'builtIn',
                label: 'Built in?',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'global',
                label: 'Global?',
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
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
        ], SORT_KEYS);

        return {
            APermissions,
            VCLink,
            canDelete,
            canUpdate,
            columns,
            displayName,
            handleDeleted: (entity: Permission) => emit('deleted', entity),
            originOptions,
            ownerOptions,
            query,
            realmOptions,
            searchFields,
            set: view.filter.set,
            translations,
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
        :component="APermissions"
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
                entity-type="permission"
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
            <VCFilterField :label="translations.filterOrigin">
                <VCFilterChoice
                    :model-value="values.builtIn"
                    :options="originOptions"
                    :label="translations.filterOrigin"
                    @update:model-value="set({ builtIn: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.realm">
                <VCFilterChoice
                    :model-value="values.realm"
                    :options="realmOptions"
                    :label="translations.realm"
                    @update:model-value="set({ realm: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.filterOwner">
                <VCFilterSelect
                    :model-value="values.owner"
                    :options="ownerOptions"
                    :label="translations.filterOwner"
                    @update:model-value="set({ owner: $event })"
                />
            </VCFilterField>
        </template>
    </AEntityDataView>
</template>
