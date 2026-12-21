<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    injectHTTPClient,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    usePermissionCheckState,
    useTranslation,
    useTranslations,
} from '@authup/client-web-kit';
import { pickEntityAPI } from '@authup/core-http-kit';
import type { EntityTypeMap } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import { normalizeError } from '@authup/errors';
import type { ObjectLiteral } from '@authup/kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { defineQuery } from '@rapiq/core';
import type {
    AssignmentAdapter,
    AssignmentSort,
    AssignmentsColumn,
} from '@vuecs/assignments';
import { VCAssignments } from '@vuecs/assignments';
import { VCButton } from '@vuecs/button';
import { useAlertDialog } from '@vuecs/overlays';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { useEntityCollectionView } from '../../composables/entity-collection-view/index.ts';
import { composeFilters } from '../../composables/filter-condition/index.ts';
import APermissionCheckDialog from '../entities/permission/APermissionCheckDialog.vue';
import { APermissionPolicyBindingButton } from '../entities/permission-policy-binding/index.ts';
import type { PermissionPolicyBindingPayload } from '../entities/permission-policy-binding/index.ts';
import { defineEntitySocketManager } from '../utility/entity/socket/index.ts';
import { buildEntitySearchCondition } from '../utility/entity/collection/utils/search.ts';
import { buildRelatedSearchCondition } from './search.ts';
import type { JunctionDefinition } from './types.ts';

type Row = ObjectLiteral & { id: string, createdAt?: string };
type Target = {
    id: string,
    name: string,
    displayName?: string | null,
    builtIn?: boolean | null,
};

/** Stands in for the name in the translated Remove title, replaced per row. */
const REMOVE_TITLE_NAME_SLOT = '%%name%%';

function toQuerySorts(sort: AssignmentSort[] | undefined) : Record<string, 'ASC' | 'DESC'> {
    const output : Record<string, 'ASC' | 'DESC'> = {};

    for (const descriptor of sort ?? []) {
        output[descriptor.key] = descriptor.direction === 'desc' ? 'DESC' : 'ASC';
    }

    return output;
}

export default defineComponent({
    components: {
        APermissionCheckDialog,
        APermissionPolicyBindingButton,
        VCAssignments,
        VCButton,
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
    emits: ['deleted', 'failed'],
    setup(props, ctx) {
        const { definition } = props;
        const relation = definition.targetRelation;
        const nameKey = `${relation}.name`;

        // One key per view, so the two views of a tab never share a search.
        const searchKey = `${relation}Q`;
        const view = useEntityCollectionView({
            filters: [searchKey],
            sort: { allowed: [nameKey, 'createdAt'], fallback: [{ key: nameKey, direction: 'asc' }] },
        });

        const search = computed({
            get: () => view.filter.values.value[searchKey] ?? '',
            set: (value: string) => view.filter.set({ [searchKey]: value || undefined }),
        });

        // The server strips a dotted key on a target the reader may not list,
        // which would present the unfiltered rows as search results. The term
        // is dropped only once that is known, so a deep link a permitted
        // reader opens loads once.
        const searchCheck = usePermissionCheckState({ name: definition.targetReadPermissions });
        const canSearch = computed(() => searchCheck.allowed.value);
        const searchDenied = computed(() => searchCheck.settled.value && !searchCheck.allowed.value);

        const client = injectHTTPClient();
        const junctionAPI = () => pickEntityAPI(client, definition.junction as keyof EntityTypeMap);
        const targetAPI = () => pickEntityAPI(client, definition.target as keyof EntityTypeMap);
        const searchEntityNames = useEntityNameSearch();

        const adapter : AssignmentAdapter<Row, Target, PermissionPolicyBindingPayload> = {
            async listAssigned(query) {
                const api = junctionAPI();

                if (!api?.getMany) {
                    return { data: [], total: 0 };
                }

                const text = searchDenied.value ? undefined : query.search;

                const response = await api.getMany(defineQuery<ObjectLiteral>({
                    filters: composeFilters({ [definition.ownerKey]: props.entity.id }, [
                        text ?
                            buildRelatedSearchCondition(relation, text, searchEntityNames(definition.target, text)) :
                            undefined,
                    ]),
                    relations: [relation],
                    sorts: toQuerySorts(query.sort),
                    pagination: { limit: query.limit, offset: query.offset },
                }));

                return { data: response.data as Row[], total: response.meta.total };
            },
            async listCandidates(query) {
                const api = targetAPI();

                if (!api?.getMany) {
                    return { data: [], total: 0 };
                }

                const text = query.search;

                const response = await api.getMany({
                    filters: composeFilters(definition.targetFilters, [
                        text ?
                            buildEntitySearchCondition(definition.target, text, searchEntityNames(definition.target, text)) :
                            undefined,
                    ]),
                    sorts: ['name'],
                    pagination: { limit: query.limit, offset: query.offset },
                });

                return { data: response.data as Target[], total: response.meta.total };
            },
            async resolveAssigned(candidates) {
                const api = junctionAPI();
                const ids = candidates.map((candidate) => candidate.id);

                if (!api?.getMany || ids.length === 0) {
                    return new Set();
                }

                const response = await api.getMany({
                    filters: {
                        [definition.ownerKey]: props.entity.id,
                        [definition.targetKey]: ids,
                    },
                    pagination: { limit: ids.length },
                });

                return new Set((response.data as Record<string, string>[]).map((row) => row[definition.targetKey]));
            },
            async assign(candidate, payload) {
                const api = junctionAPI();

                if (!api?.create) {
                    return;
                }

                await api.create({
                    [definition.ownerKey]: props.entity.id,
                    [definition.targetKey]: candidate.id,
                    ...(payload ?? {}),
                });
            },
            async unassign(row) {
                const api = junctionAPI();

                if (!api?.delete) {
                    return;
                }

                await api.delete(row.id);
            },
            candidateKey: (candidate) => candidate.id,
            rowKey: (row) => row.id,
        };

        // One template per candidate, kept across renders and reloads: the
        // binding control resets its staged choice on a new template.
        const templateCache = new Map<string, Record<string, string>>();
        const bindingTemplate = (id: string) => {
            let template = templateCache.get(id);

            if (!template) {
                template = {
                    [definition.ownerKey]: props.entity.id,
                    [definition.targetKey]: id,
                };
                templateCache.set(id, template);
            }

            return template;
        };

        const assignments = ref<{ reload: () => Promise<void> | void } | null>(null);
        const reload = () => assignments.value?.reload();

        // The channel carries the rows of every owner.
        defineEntitySocketManager({
            type: definition.junction,
            processEvent: (event) => (event.data as ObjectLiteral)[definition.ownerKey] === props.entity.id,
            onCreated: reload,
            onUpdated: reload,
            onDeleted: reload,
        });

        // A denial arriving after a deep-linked search was listed drops the term.
        watch(searchDenied, (denied) => {
            if (denied && search.value) {
                reload();
            }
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
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.REMOVE },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ABORT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ASSIGNED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.REMOVE_CONFIRM_DESCRIPTION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_CHECK },
        ]);

        const columns = computed<AssignmentsColumn[]>(() => [{
            key: 'createdAt',
            label: translations.createdAt,
            sortKey: 'createdAt',
        }]);

        const translateEntityName = useEntityNameTranslator();
        // The whole row, `builtIn` included: a built-in row shows its catalog label.
        const targetLabel = (target: Target | undefined) => (target ? translateEntityName(definition.target, target) : '');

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
            const label = targetLabel(target) || target?.name || String(row[definition.targetKey] ?? row.id);
            const template = removeTitleTemplate.value;

            if (template && template.includes(REMOVE_TITLE_NAME_SLOT)) {
                return template.replace(REMOVE_TITLE_NAME_SLOT, () => label);
            }

            return label;
        };

        const confirmDialog = useAlertDialog();
        const confirmUnassign = (row: Row) => confirmDialog({
            title: removeTitle(row),
            description: translations.removeConfirmDescription,
            confirmLabel: translations.remove,
            cancelLabel: translations.abort,
            tone: 'error',
        });

        return {
            adapter,
            assignments,
            bindingTemplate,
            canSearch,
            checking,
            columns,
            confirmUnassign,
            handleFailed: (error: unknown) => ctx.emit('failed', normalizeError(error)),
            handleUnassigned: (row: Row) => ctx.emit('deleted', row),
            hasCheckPermission,
            hasCreatePermission,
            hasDeletePermission,
            nameKey,
            relation,
            reload,
            search,
            targetLabel,
            translations,
            view,
        };
    },
});
</script>
<template>
    <VCAssignments
        ref="assignments"
        v-model:search="search"
        v-model:sort="view.sort.value"
        :adapter="adapter"
        :columns="columns"
        :sort-key="nameKey"
        :can-assign="hasCreatePermission"
        :can-unassign="hasDeletePermission"
        :can-search="canSearch"
        :confirm-unassign="confirmUnassign"
        @unassigned="handleUnassigned"
        @failed="handleFailed"
    >
        <template #actions>
            <VCButton
                v-if="checkSubject && hasCheckPermission"
                data-check-open
                color="neutral"
                variant="outline"
                :label="translations.permissionCheck"
                @click="checking = true"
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
        <template #row="{ row }">
            <span>{{ targetLabel(row[relation]) }}</span>
            <small
                v-if="row[relation] && targetLabel(row[relation]) !== row[relation].name"
                class="block text-fg-muted"
            >{{ row[relation].name }}</small>
        </template>
        <template #cell-createdAt="{ row }">
            <VCTimeago :datetime="row.createdAt" />
        </template>
        <template
            v-if="definition.rowAction === 'policyBinding'"
            #row-actions="{ row }"
        >
            <APermissionPolicyBindingButton
                :key="row.id"
                :entity-type="definition.junction"
                :entity="row"
                @updated="reload"
                @failed="handleFailed"
            />
        </template>
        <template #candidate="{ candidate }">
            <span>
                {{ targetLabel(candidate) }}
                <small
                    v-if="targetLabel(candidate) !== candidate.name"
                    class="block text-fg-muted"
                >{{ candidate.name }}</small>
            </span>
        </template>
        <template
            v-if="definition.rowAction === 'policyBinding'"
            #candidate-control="{ candidate, assigned, assign }"
        >
            <small
                v-if="assigned"
                data-assign-assigned
                class="text-fg-muted"
            >{{ translations.assigned }}</small>
            <APermissionPolicyBindingButton
                v-else
                data-assign-binding
                :entity-type="definition.junction"
                :entity="bindingTemplate(candidate.id)"
                :submit="assign"
                @failed="handleFailed"
            />
        </template>
    </VCAssignments>
</template>
