<script lang="ts">
import type { Realm } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { ARealms } from './ARealms.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { and, defineQuery } from '@rapiq/core';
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
    compactConditions,
} from '../../../composables/filter-condition/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';

const FILTER_KEYS = ['q', 'in', 'builtIn'] as const;

const SORT_KEYS = ['name', 'updatedAt', 'createdAt'];

/** The ARealms list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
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
            type: Function as PropType<(row: Realm) => string>,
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

            const conditions = compactConditions([
                props.filter,
                buildFilterSearchCondition({
                    type: EntityType.REALM,
                    text: values.q,
                    field: values.in,
                    fields: FILTER_NAME_SEARCH_FIELDS,
                    names: searchEntityNames,
                }),
                buildFilterBooleanCondition('builtIn', values.builtIn),
            ]);

            return defineQuery<Realm>({
                sorts: view.sorts.value,
                ...(conditions.length > 0 ? { filters: and(...conditions) } : {}),
            });
        });

        const canUpdate = usePermissionCheck({ name: PermissionName.REALM_UPDATE });
        const canDelete = usePermissionCheck({ name: PermissionName.REALM_DELETE });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SET_MANAGEMENT_REALM },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ORIGIN },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_CUSTOM },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.BUILT_IN },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.DISPLAY_NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.UPDATED_AT },
        ]);

        const searchFields = computed<FormOption[]>(() => [
            { value: 'name', label: translations.name },
            { value: 'displayName', label: translations.displayName },
        ]);

        const originOptions = computed<FormOption[]>(() => [
            { value: 'true', label: translations.builtIn },
            { value: 'false', label: translations.filterCustom },
        ]);

        const columns = computed<TableColumn<Realm>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'updatedAt',
                label: translations.updatedAt,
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

        return {
            ARealms,
            VCLink,
            canDelete,
            canUpdate,
            columns,
            handleDeleted: (entity: Realm) => emit('deleted', entity),
            originOptions,
            query,
            realmManagementId,
            searchFields,
            set: view.filter.set,
            setRealmManagement: store.setRealmManagement,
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
        :component="ARealms"
        :query="query"
        :columns="columns"
        :placement="placement"
        @deleted="handleDeleted"
    >
        <template #header>
            <slot name="header" />
        </template>
        <template #cell-createdAt="{ row }">
            <VCTimeago :datetime="row.createdAt" />
        </template>
        <template #cell-updatedAt="{ row }">
            <VCTimeago :datetime="row.updatedAt" />
        </template>
        <template #cell-options="{ row, deleted }">
            <VCButton
                v-if="realmManagementId !== row.id"
                :aria-label="translations.setManagementRealm"
                :title="translations.setManagementRealm"
                size="sm"
                color="primary"
                class="me-1 border border-transparent"
                @click.prevent="setRealmManagement(row)"
            >
                <template #leading>
                    <VCIcon name="fa6-solid:check" />
                </template>
            </VCButton>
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
                entity-type="realm"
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
        </template>
    </AEntityDataView>
</template>
