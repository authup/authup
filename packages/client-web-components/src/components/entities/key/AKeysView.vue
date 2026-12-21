<script setup lang="ts">
/** The AKeys list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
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
import { normalizeError } from '@authup/errors';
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
import { VCBadge } from '@vuecs/elements';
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
import { computed, useSlots } from 'vue';
import { useEntityCollectionView } from '../../../composables/entity-collection-view/index.ts';
import {
    buildFilterSearchCondition,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';

const FILTER_KEYS = ['q', 'status', 'use', 'type'] as const;

const SORT_KEYS = ['name', 'use', 'status', 'priority', 'createdAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies. */
    filter?: ICondition,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: Key) => string,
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
    deleted: [entity: Key],
    failed: [error: Error],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<Key>) => VNode[],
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
        emit('failed', normalizeError(err));
    }
};

const handleDeleted = (entity: Key) => emit('deleted', entity);
const { set } = view.filter;
const { values } = view.filter;
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter"
        :component="AKeys"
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
                    <AEntityCard :title="row.name">
                        <template #aside>
                            <VCBadge
                                :color="row.status === KeyStatus.ACTIVE ? 'success' : 'neutral'"
                                variant="soft"
                            >
                                {{ row.status }}
                            </VCBadge>
                            <VCBadge
                                color="neutral"
                                variant="soft"
                            >
                                {{ row.use }}
                            </VCBadge>
                        </template>
                        <dt>{{ translations.priority }}</dt>
                        <dd>{{ row.priority }}</dd>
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
                                entity-type="key"
                                :with-text="false"
                                :disabled="!canDelete"
                                @deleted="deleted"
                                @failed="(e: Error) => handleDeleteFailed(row, deleted, e)"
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
            </AEntityTable>
        </template>
        <template #filters>
            <VCFilterSearch
                :model-value="values.q"
                @update:model-value="set({ q: $event })"
            />
            <VCFilterField :label="translations.status">
                <VCFilterChoice
                    v-bind="view.filter.bind('status')"
                    :options="statusOptions"
                    :label="translations.status"
                />
            </VCFilterField>
            <VCFilterField :label="translations.use">
                <VCFilterChoice
                    v-bind="view.filter.bind('use')"
                    :options="useOptions"
                    :label="translations.use"
                />
            </VCFilterField>
            <VCFilterField :label="translations.type">
                <VCFilterChoice
                    v-bind="view.filter.bind('type')"
                    :options="typeOptions"
                    :label="translations.type"
                />
            </VCFilterField>
        </template>
    </AEntityCollectionView>
</template>
