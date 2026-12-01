<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { EntityType, IdentityProviderProtocol, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import AIdentityProviderIcon from './AIdentityProviderIcon.vue';
import { AIdentityProviders } from './AIdentityProviders.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterChoice, VCFilterField, VCFilterSearch } from '@vuecs/filters';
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
    buildFilterSearchCondition,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';

const FILTER_KEYS = ['q', 'in', 'protocol', 'enabled'] as const;

const SORT_KEYS = ['name', 'createdAt', 'updatedAt'];

/** The AIdentityProviders list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
        AIdentityProviderIcon,
        VCButton,
        VCFilterChoice,
        VCFilterField,
        VCFilterSearch,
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
            type: Function as PropType<(row: IdentityProvider) => string>,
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

            return defineQuery<IdentityProvider>({
                sorts: view.sorts.value,
                filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
                    props.filter,
                    buildFilterSearchCondition({
                        type: EntityType.IDENTITY_PROVIDER,
                        text: values.q,
                        field: values.in,
                        fields: FILTER_NAME_SEARCH_FIELDS,
                        names: searchEntityNames,
                    }),
                    buildFilterValueCondition('protocol', values.protocol),
                    buildFilterBooleanCondition('enabled', values.enabled),
                ]),
            });
        });

        const protocolOptions : FormOption[] = Object.values(IdentityProviderProtocol)
            .map((value) => ({ value, label: value }));

        const canUpdate = usePermissionCheck({ name: PermissionName.IDENTITY_PROVIDER_UPDATE });
        const canDelete = usePermissionCheck({ name: PermissionName.IDENTITY_PROVIDER_DELETE });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PROTOCOL },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ENABLED },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.UPDATED_AT },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.YES },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_NO },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
        ]);

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const enabledOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.yes },
            { value: 'false', label: translations.filterNo },
        ]);

        const columns = computed<TableColumn<IdentityProvider>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'protocol',
                label: translations.protocol,
                headerClass: 'text-left',
                cellClass: 'text-left',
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
            AIdentityProviders,
            VCLink,
            canDelete,
            canUpdate,
            columns,
            enabledOptions,
            handleDeleted: (entity: IdentityProvider) => emit('deleted', entity),
            protocolOptions,
            query,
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
        :component="AIdentityProviders"
        :query="query"
        :columns="columns"
        :placement="placement"
        @deleted="handleDeleted"
    >
        <template #header>
            <slot name="header" />
        </template>
        <template #cell-name="{ row }">
            <span class="flex items-center gap-2">
                <AIdentityProviderIcon :entity="row" />
                {{ row.name }}
            </span>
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
                entity-type="identityProvider"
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
            <VCFilterField :label="translations.protocol">
                <VCFilterChoice
                    :model-value="values.protocol"
                    :options="protocolOptions"
                    :label="translations.protocol"
                    @update:model-value="set({ protocol: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.enabled">
                <VCFilterChoice
                    :model-value="values.enabled"
                    :options="enabledOptions"
                    :label="translations.enabled"
                    @update:model-value="set({ enabled: $event })"
                />
            </VCFilterField>
        </template>
    </AEntityDataView>
</template>
