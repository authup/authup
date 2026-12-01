<script lang="ts">
import type { Client } from '@authup/core-kit';
import { ClientAuthMethod, EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslations,
} from '@authup/client-web-kit';
import { AClients } from './AClients.ts';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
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
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { useEntityDataView } from '../../../composables/data-view/index.ts';
import {
    FILTER_NAME_SEARCH_FIELDS,
    buildFilterBooleanCondition,
    buildFilterDateConditions,
    buildFilterSearchCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';
import APathScopeFilter from '../../data-view/APathScopeFilter.vue';
import { useDateRangeFilter } from '../../data-view/date-range.ts';

const FILTER_KEYS = ['q', 'in', 'active', 'builtIn', 'from', 'to'] as const;

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

/** The AClients list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
        APathScopeFilter,
        VCButton,
        VCFilterChoice,
        VCFilterField,
        VCFilterSearch,
        VCFormDateRange,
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
            type: Function as PropType<(row: Client) => string>,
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

        // The folder COLUMN is ungated: the `path` relation is deliberately
        // ungated server-side (a folder row is organizational metadata, so a
        // reader of the row may see where it is filed). What PATH_READ gates
        // is the folder tree and the request behind it.
        const pathRead = usePermissionCheckState({ name: PermissionName.PATH_READ });

        const view = useEntityDataView({
            filters: FILTER_KEYS,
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

            return defineQuery<Client>({
                filters: composeFilters({
                    realmId: [realmManagementId.value ?? null, null],
                    ...view.pathScope?.filters.value,
                }, [
                    props.filter,
                    buildFilterSearchCondition({
                        type: EntityType.CLIENT,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterBooleanCondition('active', values.active),
                    buildFilterBooleanCondition('builtIn', values.builtIn),
                    ...buildFilterDateConditions('createdAt', values.from, values.to),
                ]),
                relations: ['path'],
                sorts: view.sorts.value,
            });
        });

        const date = useDateRangeFilter(view.filter);

        const canUpdate = usePermissionCheck({ name: PermissionName.CLIENT_UPDATE });
        const canDelete = usePermissionCheck({ name: PermissionName.CLIENT_DELETE });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PATH },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.STATUS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.UPDATED_AT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVE },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.INACTIVE },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.AUTH_METHOD },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.AUTH_METHOD_NONE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.AUTH_METHOD_SECRET },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.AUTH_METHOD_TLS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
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

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const authMethodLabel = (method: `${ClientAuthMethod}`) => {
            switch (method) {
                case ClientAuthMethod.SECRET:
                    return translations.authMethodSecret;
                case ClientAuthMethod.TLS:
                    return translations.authMethodTls;
                default:
                    return translations.authMethodNone;
            }
        };

        const columns = computed<TableColumn<Client>[]>(() => withSortableColumns([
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
            },
            {
                key: 'active',
                label: translations.active,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'authMethod',
                label: translations.authMethod,
                headerClass: 'text-center',
                cellClass: 'text-center',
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

        return {
            AClients,
            VCLink,
            activeOptions,
            authMethodLabel,
            canDelete,
            canUpdate,
            columns,
            date,
            handleDeleted: (entity: Client) => emit('deleted', entity),
            pathRead: pathRead.allowed,
            originOptions,
            query,
            searchFields,
            translations,
            values: view.filter.values,
            set: view.filter.set,
            view,
        };
    },
});
</script>
<template>
    <AEntityDataView
        :view="view"
        :realtime="!filter"
        :component="AClients"
        :query="query"
        :columns="columns"
        :placement="placement"
        @deleted="handleDeleted"
    >
        <template #header>
            <slot name="header" />
        </template>
        <template #cell-path="{ row }">
            {{ row.path?.path ?? '' }}
        </template>
        <template #cell-active="{ row }">
            <VCIcon
                :name="row.active ? 'fa6-solid:check' : 'fa6-solid:xmark'"
                :class="row.active ? 'text-success-600' : 'text-error-600'"
            />
        </template>
        <template #cell-authMethod="{ row }">
            {{ authMethodLabel(row.authMethod) }}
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
                entity-type="client"
                :with-text="false"
                :disabled="!canDelete"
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
            <VCFilterField :label="translations.status">
                <VCFilterChoice
                    :model-value="values.active"
                    :options="activeOptions"
                    :label="translations.status"
                    @update:model-value="set({ active: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.filterOrigin">
                <VCFilterChoice
                    :model-value="values.builtIn"
                    :options="originOptions"
                    :label="translations.filterOrigin"
                    @update:model-value="set({ builtIn: $event })"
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
    </AEntityDataView>
</template>
