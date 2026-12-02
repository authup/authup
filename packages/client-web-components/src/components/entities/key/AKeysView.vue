<script lang="ts">
import type { Key } from '@authup/core-kit';
import { EntityType, KeyStatus, PermissionName } from '@authup/core-kit';
import { JWKType, JWKUse } from '@authup/specs';
import {
    extractErrorContext,
    injectHTTPClient,
    injectStore,
    useEntityNameSearch,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { AKeys } from './AKeys.ts';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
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
import { useAlertDialog } from '@vuecs/overlays';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import { storeToRefs } from 'pinia';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { useEntityDataView } from '../../../composables/data-view/index.ts';
import {
    buildFilterSearchCondition,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';

const FILTER_KEYS = ['q', 'status', 'use', 'type'] as const;

const SORT_KEYS = ['name', 'use', 'status', 'priority', 'createdAt'];

/** The AKeys list with its filter rail, search, sorting and URL state. */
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
            type: Function as PropType<(row: Key) => string>,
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
    emits: ['deleted', 'failed'],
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

            return defineQuery<Key>({
                sorts: view.sorts.value,
                filters: composeFilters({ realmId: [realmManagementId.value ?? null, null] }, [
                    props.filter,
                    buildFilterSearchCondition({
                        type: EntityType.KEY,
                        text: values.q,
                        field: '',
                        fields: [],
                        names: searchEntityNames,
                    }),
                    buildFilterValueCondition('status', values.status),
                    buildFilterValueCondition('use', values.use),
                    buildFilterValueCondition('type', values.type),
                ]),
            });
        });

        const statusOptions : FormOption[] = Object.values(KeyStatus)
            .map((value) => ({ value, label: value }));

        const useOptions : FormOption[] = Object.values(JWKUse)
            .map((value) => ({ value, label: value }));

        const typeOptions : FormOption[] = Object.values(JWKType)
            .map((value) => ({ value, label: value }));

        const canUpdate = usePermissionCheck({ name: PermissionName.KEY_UPDATE });
        const canDelete = usePermissionCheck({ name: PermissionName.KEY_DELETE });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.USE },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.STATUS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PRIORITY },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.TYPE },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.KEY_DELETE_FORCE_CONFIRM_TITLE },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.DELETE },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ABORT },
        ]);

        const columns = computed<TableColumn<Key>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'use',
                label: translations.use,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'status',
                label: translations.status,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'priority',
                label: translations.priority,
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

        const httpClient = injectHTTPClient();
        const confirmDialog = useAlertDialog();
        const translate = useTranslate();

        // Deleting a referenced enc key answers 409 with the dependent-blob
        // count: confirm the crypto-shred and retry with force.
        const handleDeleteFailed = async (
            row: Key,
            deletedCb: (item: Key) => void,
            e: Error,
        ) => {
            const ctx = extractErrorContext(e);

            if (ctx.status !== 409 || typeof ctx.data?.references !== 'number') {
                emit('failed', e);

                return;
            }

            const confirmed = await confirmDialog({
                title: translations.keyDeleteForceConfirmTitle,
                description: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.KEY_DELETE_FORCE_CONFIRM_DESCRIPTION,
                    data: { count: ctx.data.references },
                }),
                confirmLabel: translations.delete,
                cancelLabel: translations.abort,
                tone: 'error',
            });

            if (!confirmed) {
                return;
            }

            try {
                const deleted = await httpClient.key.delete(row.id, { force: true });

                deletedCb({ ...deleted.data, id: row.id });
            } catch (err) {
                emit('failed', err);
            }
        };

        return {
            AKeys,
            VCLink,
            canDelete,
            canUpdate,
            columns,
            handleDeleteFailed,
            handleDeleted: (entity: Key) => emit('deleted', entity),
            query,
            set: view.filter.set,
            statusOptions,
            translations,
            typeOptions,
            useOptions,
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
        :component="AKeys"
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
                entity-type="key"
                :with-text="false"
                :disabled="!canDelete"
                @deleted="deleted"
                @failed="(e: Error) => handleDeleteFailed(row, deleted, e)"
            />
        </template>
        <template #filters>
            <VCFilterSearch
                :model-value="values.q"
                @update:model-value="set({ q: $event })"
            />
            <VCFilterField :label="translations.status">
                <VCFilterChoice
                    :model-value="values.status"
                    :options="statusOptions"
                    :label="translations.status"
                    @update:model-value="set({ status: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.use">
                <VCFilterChoice
                    :model-value="values.use"
                    :options="useOptions"
                    :label="translations.use"
                    @update:model-value="set({ use: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.type">
                <VCFilterChoice
                    :model-value="values.type"
                    :options="typeOptions"
                    :label="translations.type"
                    @update:model-value="set({ type: $event })"
                />
            </VCFilterField>
        </template>
    </AEntityDataView>
</template>
