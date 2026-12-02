<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
// Upstream: tada5hi/vuecs#1825, #1833, #1835 (local view until @vuecs/assignments can bind its search and page)
import type { EntityTypeMap } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslation,
    useTranslations,
} from '@authup/client-web-kit';
import type { ObjectLiteral } from '@authup/kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { VCFilterSearch } from '@vuecs/filters';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import type { PropType, SlotsType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
} from 'vue';
import { useEntityDataView } from '../../composables/data-view/index.ts';
import { composeFilters } from '../../composables/filter-condition/index.ts';
import AEntityDataView from '../data-view/AEntityDataView.vue';
import APermissionCheckDialog from '../entities/permission/APermissionCheckDialog.vue';
import { APermissionPolicyBindingButton } from '../entities/permission-policy-binding/index.ts';
import { AEntityDelete } from '../utility/entity/AEntityDelete.ts';
import {
    defineEntityCollectionManager,
    defineEntityCollectionVEmitOptions,
    defineEntityCollectionVProps,
} from '../utility/entity/collection/index.ts';
import type { EntityCollectionVSlots } from '../utility/entity/collection/index.ts';
import AJunctionAssignDialog from './AJunctionAssignDialog.vue';
import { buildRelatedSearchCondition } from './search.ts';
import type { JunctionDefinition, JunctionEntityType } from './types.ts';

type Row = ObjectLiteral & { id: string };
type Target = {
    name?: string,
    displayName?: string,
    builtIn?: boolean
};

/** Stands in for the name in the translated Remove title, replaced per row. */
const REMOVE_TITLE_NAME_SLOT = '%%name%%';

type JunctionRecord = EntityTypeMap[JunctionEntityType];

export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
        AJunctionAssignDialog,
        APermissionCheckDialog,
        APermissionPolicyBindingButton,
        VCButton,
        VCFilterSearch,
        VCTimeago,
    },
    props: {
        entity: {
            type: Object as PropType<{ id: string, realmId?: string | null }>,
            required: true,
        },
        definition: {
            type: Object as PropType<JunctionDefinition>,
            required: true,
        },
        /**
         * The identity type of the record, on an identity's permissions view:
         * offers checking one permission for it.
         */
        checkSubject: {
            type: String as PropType<'user' | 'client'>,
            default: undefined,
        },
    },
    emits: defineEntityCollectionVEmitOptions<JunctionRecord>(),
    setup(props, ctx) {
        const { definition } = props;
        const relation = definition.targetRelation;
        const nameKey = `${relation}.name`;
        const sortKeys = [nameKey, 'createdAt'];

        // One key per view, so the two views of a tab never share a search.
        const searchKey = `${relation}Q`;
        const view = useEntityDataView({
            filters: [searchKey],
            sort: { allowed: sortKeys, fallback: [{ key: nameKey, direction: 'asc' }] },
        });

        // The server strips a dotted key on a target the reader may not list,
        // which would present the unfiltered rows as search results. The term
        // is dropped only once that is known, so a deep link a permitted
        // reader opens loads once.
        const searchCheck = usePermissionCheckState({ name: definition.targetReadPermissions });
        const canSearch = computed(() => searchCheck.allowed.value);
        const searchDenied = computed(() => searchCheck.settled.value && !searchCheck.allowed.value);
        const searchEntityNames = useEntityNameSearch();

        const query = computed(() => {
            const text = searchDenied.value ? undefined : view.filter.values.value[searchKey];

            return defineQuery<ObjectLiteral>({
                filters: composeFilters({ [definition.ownerKey]: props.entity.id }, [
                    text ?
                        buildRelatedSearchCondition(relation, text, searchEntityNames(definition.target, text)) :
                        undefined,
                ]),
                relations: [relation],
                sorts: view.sorts.value,
            });
        });

        const collection = defineComponent({
            props: defineEntityCollectionVProps<JunctionRecord>(),
            emits: defineEntityCollectionVEmitOptions<JunctionRecord>(),
            slots: Object as SlotsType<EntityCollectionVSlots<JunctionRecord>>,
            setup(collectionProps, collectionCtx) {
                const { render } = defineEntityCollectionManager({
                    type: definition.junction,
                    props: collectionProps,
                    setup: collectionCtx,
                    // The channel carries the rows of every owner.
                    socket: { processEvent: (event) => (event.data as ObjectLiteral)[definition.ownerKey] === props.entity.id },
                });

                return () => render();
            },
        });

        const hasCreatePermission = usePermissionCheck({ name: definition.createPermission });
        const hasDeletePermission = usePermissionCheck({ name: definition.deletePermission });
        // the dialog lists permissions, which the server filters by these grants
        const hasCheckGrant = usePermissionCheck({ name: PermissionName.PERMISSION_CHECK });
        const hasPermissionRead = usePermissionCheck({
            name: [
                PermissionName.PERMISSION_READ,
                PermissionName.PERMISSION_UPDATE,
                PermissionName.PERMISSION_DELETE,
            ],
        });
        const hasCheckPermission = computed(() => hasCheckGrant.value && hasPermissionRead.value);
        const checking = ref(false);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ASSIGN },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.REMOVE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REMOVE_CONFIRM_DESCRIPTION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK },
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

        const translateEntityName = useEntityNameTranslator();
        const targetLabel = (row: Row) => {
            const target = row[relation] as Target | undefined;

            return target ? translateEntityName(definition.target, target) : '';
        };

        // The prompt names the assignment, never the entity type: "Delete
        // role?" would read as deleting the role itself. The title is built
        // synchronously from one translated template, and falls back to the
        // row's own label while that resolves, so a click never opens the
        // generic prompt.
        const removeTitleTemplate = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ASSIGNMENT_REMOVE_CONFIRM_TITLE,
            data: { name: REMOVE_TITLE_NAME_SLOT },
        });

        const removeTitle = (row: Row) : string => {
            const target = row[relation] as Target | undefined;
            const label = targetLabel(row) || target?.name || String(row[definition.targetKey] ?? row.id);
            const template = removeTitleTemplate.value;

            if (template && template.includes(REMOVE_TITLE_NAME_SLOT)) {
                return template.replace(REMOVE_TITLE_NAME_SLOT, () => label);
            }

            return label;
        };

        return {
            assigning,
            checking,
            hasCheckPermission,
            canSearch,
            collection,
            columns,
            handleDeleted: (entity: JunctionRecord) => ctx.emit('deleted', entity),
            handleFailed: (error: Error) => ctx.emit('failed', error),
            hasCreatePermission,
            hasDeletePermission,
            nameCell: `cell-${nameKey}`,
            query,
            relation,
            removeTitle,
            searchValue: computed(() => view.filter.values.value[searchKey]),
            searchKey,
            set: view.filter.set,
            targetLabel,
            translations,
            view,
        };
    },
});
</script>
<template>
    <AEntityDataView
        :view="view"
        :component="collection"
        :query="query"
        :columns="columns"
        :placement="canSearch ? 'right' : 'none'"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header="{ load }">
            <div class="mb-3 flex justify-end gap-2">
                <VCButton
                    v-if="checkSubject && hasCheckPermission"
                    data-check-open
                    size="sm"
                    color="neutral"
                    variant="outline"
                    :label="translations.permissionCheck"
                    @click="checking = true"
                />
                <VCButton
                    v-if="hasCreatePermission"
                    data-assign-open
                    size="sm"
                    color="primary"
                    :label="translations.assign"
                    @click="assigning = true"
                />
            </div>
            <AJunctionAssignDialog
                v-model:open="assigning"
                :definition="definition"
                :owner-id="entity.id"
                @assigned="load()"
                @failed="handleFailed"
            />
            <APermissionCheckDialog
                v-if="checkSubject"
                v-model:open="checking"
                :subject="checkSubject"
                :subject-id="entity.id"
                :subject-realm-id="entity.realmId ?? null"
                @failed="handleFailed"
            />
        </template>
        <template #[nameCell]="{ row }">
            <span>{{ targetLabel(row) }}</span>
            <small
                v-if="row[relation] && targetLabel(row) !== row[relation].name"
                class="block text-fg-muted"
            >{{ row[relation].name }}</small>
        </template>
        <template #cell-createdAt="{ row }">
            <VCTimeago :datetime="row.createdAt" />
        </template>
        <template #cell-options="{ row, deleted, updated }">
            <span class="inline-flex items-center gap-1">
                <APermissionPolicyBindingButton
                    v-if="definition.rowAction === 'policyBinding'"
                    :key="row.id"
                    :entity-type="definition.junction"
                    :entity="row"
                    @updated="updated"
                    @failed="handleFailed"
                />
                <AEntityDelete
                    :entity-id="row.id"
                    :entity-type="definition.junction"
                    :with-text="false"
                    :prompt-title="removeTitle(row)"
                    :prompt-description="translations.removeConfirmDescription"
                    :action-label="translations.remove"
                    :disabled="!hasDeletePermission"
                    @deleted="deleted"
                    @failed="handleFailed"
                />
            </span>
        </template>
        <template #filters>
            <VCFilterSearch
                :model-value="searchValue"
                @update:model-value="set({ [searchKey]: $event })"
            />
        </template>
    </AEntityDataView>
</template>
