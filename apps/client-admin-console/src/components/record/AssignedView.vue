<script lang="ts">
import type { EntityCollectionVEmitOptions, EntityListQueryInput } from '@authup/client-web-kit';
import type { UserRole } from '@authup/core-kit';
import {
    AEntityDelete,
    APagination,
    defineEntityCollectionManager,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import {
    AFilterLayout,
    AFilterRail,
    AFilterSearch,
    buildFilterValueCondition,
    composeFilters,
    useFilterQuery,
    useTableSort,
    watchFilterReload,
    withSortableColumns,
} from '@authup/client-web-admin-kit';
import type { ObjectLiteral } from '@authup/kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { contains, defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import type { PropType, SetupContext } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { JunctionDefinitions } from '../../config/layout/junctions.ts';
import AssignDialog from './AssignDialog.vue';

type Row = ObjectLiteral & { id: string };

export default defineComponent({
    components: {
        AEntityDelete,
        AFilterLayout,
        AFilterRail,
        AFilterSearch,
        APagination,
        AssignDialog,
        VCButton,
        VCTimeago,
    },
    props: {
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
        junction: {
            type: String,
            required: true,
        },
    },
    emits: ['failed'],
    setup(props, ctx) {
        const definition = JunctionDefinitions[props.junction];
        const relation = definition.targetRelation;
        const nameKey = `${relation}.name`;
        const sortKeys = [nameKey, 'createdAt'];

        // One key per view, so the two views of a tab never share a search.
        const searchKey = `${relation}Q`;
        const filter = useFilterQuery([searchKey]);
        const sort = useTableSort({
            allowed: sortKeys,
            fallback: [{ key: nameKey, direction: 'asc' }],
        });

        const query = computed(() => defineQuery<ObjectLiteral>({
            filters: composeFilters({ [definition.ownerKey]: props.entity.id }, [
                filter.values.value[searchKey] ?
                    contains(nameKey, filter.values.value[searchKey]) :
                    buildFilterValueCondition(nameKey, ''),
            ]),
            relations: [relation],
            sorts: sort.sorts.value,
        }));

        const manager = defineEntityCollectionManager({
            type: definition.junction as 'userRole',
            props: {},
            setup: ctx as unknown as SetupContext<EntityCollectionVEmitOptions<UserRole>>,
            query: () => query.value as EntityListQueryInput<UserRole>,
        });

        const collection = computed(() => ({
            load: manager.load,
            busy: manager.busy.value,
        }));

        watchFilterReload(query, () => collection.value);

        const hasCreatePermission = usePermissionCheck({ name: definition.createPermission });
        const hasDeletePermission = usePermissionCheck({ name: definition.deletePermission });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ASSIGN },
        ]);

        const columns = computed<TableColumn<Row>[]>(() => withSortableColumns([
            {
                key: nameKey,
                label: translations.name,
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
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ], sortKeys));

        const assigning = ref(false);

        const handleAssigned = () => {
            manager.load();
        };

        return {
            assigning,
            columns,
            definition,
            filter,
            handleAssigned,
            hasCreatePermission,
            hasDeletePermission,
            manager,
            nameCell: `cell-${nameKey}`,
            relation,
            searchValue: computed(() => filter.values.value[searchKey]),
            searchKey,
            sortState: sort.state,
            translations,
        };
    },
});
</script>
<template>
    <AFilterLayout>
        <div class="mb-3 flex justify-end">
            <VCButton
                v-if="hasCreatePermission"
                data-assign-open
                size="sm"
                color="primary"
                :label="translations.assign"
                @click="assigning = true"
            />
        </div>
        <VCTable
            v-model:sort="sortState"
            :data="manager.data.value"
            must-sort
            :columns="columns"
            :busy="manager.busy.value"
        >
            <template #[nameCell]="{ row }">
                {{ row[relation]?.name }}
            </template>
            <template #cell-createdAt="{ row }">
                <VCTimeago :datetime="row.createdAt" />
            </template>
            <template #cell-options="{ row }">
                <AEntityDelete
                    :entity-id="row.id"
                    :entity-type="definition.junction"
                    :with-text="false"
                    :disabled="!hasDeletePermission"
                    @deleted="manager.handleDeleted"
                />
            </template>
        </VCTable>
        <APagination
            :busy="manager.busy.value"
            :meta="manager.meta.value"
            :load="manager.load"
        />
        <AssignDialog
            v-model:open="assigning"
            :definition="definition"
            :owner-id="entity.id"
            @assigned="handleAssigned"
        />
        <template #filters>
            <AFilterRail
                :active="filter.active.value"
                @reset="filter.reset"
            >
                <AFilterSearch
                    :model-value="searchValue"
                    @update:model-value="filter.set({ [searchKey]: $event })"
                />
            </AFilterRail>
        </template>
    </AFilterLayout>
</template>
