<script lang="ts">
import type { EntityListQueryInput, ListLoadFn } from '@authup/client-web-kit';
import {
    AEntityDelete,
    APagination,
    ASearch,
    ATrustAnchors,
    injectHTTPClient,
    injectStore,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { defineQuery } from '@rapiq/core';
import type { TrustAnchor } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import type { TableColumn } from '@vuecs/table';
import { VCTimeago } from '@vuecs/timeago';
import { storeToRefs } from 'pinia';
import { computed, defineComponent, ref } from 'vue';
import EntityActivity from '../../../components/stats/EntityActivity.vue';
import type { EntityStatsLoadFn } from '../../../composables/entity-stats.ts';
import { watchFilterReload } from '../../../composables/filter-query.ts';
import { useTableSort, withSortableColumns } from '../../../composables/table-sort.ts';

const TRUST_ANCHOR_SORT_KEYS = ['name', 'enabled', 'createdAt'];

// VCTable deliberately stays globally registered; see structure.md → Table usage.
export default defineComponent({
    components: {
        EntityActivity,
        AEntityDelete,
        APagination,
        ASearch,
        ATrustAnchors,
        VCButton,
        VCIcon,
        VCTimeago,
    },
    emits: ['deleted', 'failed'],
    setup(_props, { emit }) {
        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);
        const sort = useTableSort({
            allowed: TRUST_ANCHOR_SORT_KEYS,
            fallback: [],
            multiple: true,
        });
        const query = computed(() => defineQuery<TrustAnchor>({
            filters: { realmId: [realmManagementId.value ?? null, null] },
            sorts: sort.sorts.value,
        }));

        const collection = ref<{ load: ListLoadFn<EntityListQueryInput<TrustAnchor>>, busy: boolean } | null>(null);

        watchFilterReload(sort.fingerprint, () => collection.value);

        const httpClient = injectHTTPClient();
        const loadStats : EntityStatsLoadFn = (input) => httpClient.trustAnchor.getStats(input);

        const hasEditPermission = usePermissionCheck({ name: PermissionName.KEY_UPDATE });
        const hasDropPermission = usePermissionCheck({ name: PermissionName.KEY_DELETE });
        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.NAME,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.ENABLED,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.CREATED_AT,
            },
            {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.DETAILS,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.ACTIVE,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.INACTIVE,
            },
        ]);

        const columns = computed<TableColumn<TrustAnchor>[]>(() => withSortableColumns([
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'enabled',
                label: translations.enabled,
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
        ], TRUST_ANCHOR_SORT_KEYS));

        return {
            collection,
            columns,
            handleDeleted: (entity: TrustAnchor) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            hasDropPermission,
            hasEditPermission,
            loadStats,
            query,
            sortState: sort.state,
            translations,
            VCLink,
        };
    },
});
</script>

<template>
    <ATrustAnchors
        ref="collection"
        :query="query"
        @deleted="handleDeleted"
    >
        <template #header="props">
            <EntityActivity
                type="trustAnchor"
                :load="loadStats"
            />
            <ASearch
                :load="props.load"
                :busy="props.busy"
            />
        </template>
        <template #footer="props">
            <APagination
                :busy="props.busy"
                :meta="props.meta"
                :load="props.load"
            />
        </template>
        <template #body="props">
            <VCTable
                v-model:sort="sortState"
                :data="props.data"
                :columns="columns"
                :busy="props.busy"
                must-sort
                multi-sort
            >
                <template #cell-enabled="{ row }">
                    <span :class="row.enabled ? 'text-success' : 'text-muted'">
                        {{ row.enabled ? translations.active : translations.inactive }}
                    </span>
                </template>
                <template #cell-createdAt="{ row }">
                    <VCTimeago :datetime="row.createdAt" />
                </template>
                <template #cell-options="{ row }">
                    <VCButton
                        :as="VCLink"
                        :to="hasEditPermission ? `/trust-anchors/${row.id}` : undefined"
                        :aria-label="translations.details"
                        :title="translations.details"
                        size="sm"
                        color="primary"
                        variant="outline"
                        class="me-1"
                        :disabled="!hasEditPermission"
                    >
                        <template #leading>
                            <VCIcon name="fa6-solid:bars" />
                        </template>
                    </VCButton>
                    <AEntityDelete
                        :entity-id="row.id"
                        entity-type="trustAnchor"
                        :with-text="false"
                        :disabled="!hasDropPermission"
                        @deleted="props.deleted"
                        @failed="handleFailed"
                    />
                </template>
            </VCTable>
        </template>
    </ATrustAnchors>
</template>
