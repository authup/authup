<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { Client, EffectivePermission, Permission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { injectHTTPClient, useEntityNameTranslator, useTranslations } from '@authup/client-web-kit';
import { APagination } from '@authup/client-web-components';
import { defineQuery } from '@rapiq/core';
import { VCFormInput } from '@vuecs/forms';
import { VCLink } from '@vuecs/link';
import type { TableColumn } from '@vuecs/table';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';

const PAGE_LIMIT = 25;

/**
 * The permissions a user or client holds, one row per permission with the
 * sources it is held through. Read-only: a permission is changed on its
 * source, the direct assignment or the role.
 */
export default defineComponent({
    components: {
        APagination,
        VCFormInput,
        VCLink,
    },
    props: {
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
        subject: {
            type: String as PropType<'user' | 'client'>,
            required: true,
        },
    },
    emits: ['failed'],
    setup(props, { emit }) {
        const httpClient = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();

        const items = ref<EffectivePermission[]>([]);
        const clientNames = ref<Record<string, string>>({});

        // The owning clients of the listed permissions, by name: one read for
        // all of them, best effort (a reader without CLIENT_READ sees the id).
        const loadClientNames = async (rows: EffectivePermission[]) => {
            const ids = [...new Set(rows
                .map((row) => row.permission.clientId)
                .filter((id): id is string => !!id))];

            if (ids.length === 0) {
                clientNames.value = {};

                return;
            }

            try {
                const response = await httpClient.client.getMany(defineQuery<Client>({
                    filters: { id: ids },
                    pagination: { limit: ids.length },
                }));

                clientNames.value = Object.fromEntries(response.data
                    .map((client) => [client.id, client.displayName || client.name]));
            } catch {
                clientNames.value = {};
            }
        };
        const busy = ref(false);
        const term = ref('');
        const offset = ref(0);

        const load = async () => {
            busy.value = true;

            try {
                const api = props.subject === 'user' ? httpClient.user : httpClient.client;
                const response = await api.getEffectivePermissions(props.entity.id);

                items.value = response.data;
                await loadClientNames(response.data);
            } catch (e) {
                items.value = [];
                emit('failed', e);
            } finally {
                busy.value = false;
            }
        };

        watch(() => [props.subject, props.entity.id], load, { immediate: true });
        watch(term, () => {
            offset.value = 0;
        });

        const permissionLabel = (permission: Permission) => translateEntityName(EntityType.PERMISSION, permission);

        const filtered = computed(() => {
            const needle = term.value.trim().toLowerCase();

            if (!needle) {
                return items.value;
            }

            return items.value.filter((item) => [item.permission.name, item.permission.displayName, permissionLabel(item.permission)]
                .some((value) => !!value && value.toLowerCase().includes(needle)));
        });

        const page = computed(() => filtered.value.slice(offset.value, offset.value + PAGE_LIMIT));

        const meta = computed(() => ({
            total: filtered.value.length,
            pagination: { limit: PAGE_LIMIT, offset: offset.value },
        }));

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.PERMISSION, 
                count: 1, 
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY, 
                key: TranslatorTranslationEntityKey.CLIENT, 
                count: 1, 
            },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_SOURCES },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.PERMISSION_SOURCE_DIRECT },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.JUNCTION_REALM_SCOPE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.REALM_SCOPE_NONE },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.REALM_SCOPE_OWN },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.REALM_SCOPE_OWN_OR_NULL },
            { namespace: TranslatorTranslationNamespace.CLIENT, key: TranslatorTranslationClientKey.REALM_SCOPE_ANY },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SEARCH },
        ]);

        const scopeLabels = computed<Record<string, string>>(() => ({
            none: translations.realmScopeNone,
            own: translations.realmScopeOwn,
            ownOrNull: translations.realmScopeOwnOrNull,
            any: translations.realmScopeAny,
        }));

        const columns = computed<TableColumn<EffectivePermission>[]>(() => [
            {
                key: 'permission',
                label: translations.permission,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'sources',
                label: translations.permissionSources,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'client',
                label: translations.client,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'realmScope',
                label: translations.junctionRealmScope,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
        ]);

        return {
            busy,
            clientNames,
            columns,
            load: (data?: { pagination?: { offset?: number } }) => {
                offset.value = data?.pagination?.offset ?? 0;
            },
            meta,
            page,
            permissionLabel,
            scopeLabels,
            term,
            translations,
        };
    },
});
</script>
<template>
    <div>
        <VCFormInput
            v-model="term"
            type="search"
            class="mb-3"
            :aria-label="translations.search"
            :placeholder="translations.search"
        />
        <VCTable
            :data="page"
            :columns="columns"
            :busy="busy"
        >
            <template #cell-permission="{ row }">
                <div class="leading-tight">
                    {{ permissionLabel(row.permission) }}
                    <div class="text-xs text-fg-muted">
                        {{ row.permission.name }}
                    </div>
                </div>
            </template>
            <template #cell-sources="{ row }">
                <span
                    v-for="(source, index) in row.sources"
                    :key="source.type === 'role' ? source.role.id : 'direct'"
                >
                    <template v-if="index > 0">, </template>
                    <VCLink
                        v-if="source.type === 'role'"
                        :to="`/roles/${source.role.id}`"
                    >
                        {{ source.role.displayName || source.role.name }}
                    </VCLink>
                    <template v-else>{{ translations.permissionSourceDirect }}</template>
                </span>
            </template>
            <template #cell-client="{ row }">
                <VCLink
                    v-if="row.permission.clientId"
                    :to="`/clients/${row.permission.clientId}`"
                >
                    {{ clientNames[row.permission.clientId] ?? row.permission.clientId }}
                </VCLink>
                <template v-else>
                    -
                </template>
            </template>
            <template #cell-realmScope="{ row }">
                {{ scopeLabels[row.realmScope] ?? row.realmScope }}
            </template>
        </VCTable>
        <APagination
            class="mt-3"
            :meta="meta"
            :load="load"
        />
    </div>
</template>
