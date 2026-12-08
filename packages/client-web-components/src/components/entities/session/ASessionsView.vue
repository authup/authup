<script lang="ts">
import type { Session } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import { injectStore, usePermissionCheck, useTranslations } from '@authup/client-web-kit';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { ASessions } from './ASessions.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import {
    and,
    defineQuery,
    gte,
    lte,
} from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { storeParam } from '@vuecs/core';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import { VCFilterChoice, VCFilterField, VCFilterSelect } from '@vuecs/filters';
import { VCFormCheckbox, VCFormDateRange } from '@vuecs/forms';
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
    buildFilterDateConditions,
    buildFilterValueCondition,
    composeFilters,
} from '../../../composables/filter-condition/index.ts';
import { useClientFilterOptions } from '../../../composables/filter-options/index.ts';
import AEntityDataView from '../../data-view/AEntityDataView.vue';
import { useDateRangeFilter } from '../../data-view/date-range.ts';

// Raw strings except the switch: a value filter keeps rapiq's negation and
// comma-list syntax.
const FILTER_SCHEMA = {
    kind: storeParam.string(),
    client: storeParam.string(),
    from: storeParam.string(),
    to: storeParam.string(),
    expiring: storeParam.boolean(),
};

const SORT_KEYS = ['seenAt', 'expiresAt'];

/** How far ahead "expiring soon" looks. */
const EXPIRING_SOON_WINDOW = 24 * 60 * 60 * 1000;

/** Sessions that have not expired yet and will within the window. */
function buildExpiringSoonCondition() : ICondition {
    const now = new Date();

    return and(
        gte('expiresAt', now.toISOString()),
        lte('expiresAt', new Date(now.getTime() + EXPIRING_SOON_WINDOW).toISOString()),
    );
}

/** The ASessions list with its filter rail, search, sorting and URL state. */
export default defineComponent({
    components: {
        AEntityDataView,
        AEntityDelete,
        VCButton,
        VCFilterChoice,
        VCFilterField,
        VCFilterSelect,
        VCFormCheckbox,
        VCFormDateRange,
        VCIcon,
        VCLink,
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
            type: Function as PropType<(row: Session) => string>,
            default: undefined,
        },
        /** The link of a session's user; without it the name is plain text. */
        userTo: {
            type: Function as PropType<(id: string) => string>,
            default: undefined,
        },
        /** The link of a session's client; without it the name is plain text. */
        clientTo: {
            type: Function as PropType<(id: string) => string>,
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
        const { realmManagementId, sessionId } = storeToRefs(store);

        const view = useEntityDataView({
            filters: FILTER_SCHEMA,
            sort: { allowed: SORT_KEYS, fallback: [{ key: 'seenAt', direction: 'desc' }] },
        });

        // The expiry window is taken when the query is composed, so a reload
        // through a filter change moves it along.
        const query = computed(() => {
            const values = view.filter.values.value;

            return defineQuery<Session>({
                filters: composeFilters({ realmId: realmManagementId.value ?? null }, [
                    props.filter,
                    buildFilterValueCondition('subKind', values.kind),
                    buildFilterValueCondition('clientId', values.client),
                    ...buildFilterDateConditions('seenAt', values.from, values.to),
                    values.expiring ? buildExpiringSoonCondition() : undefined,
                ]),
                relations: ['user', 'client'],
                sorts: view.sorts.value,
            });
        });

        const date = useDateRangeFilter(view.filter);

        const expiringSoon = computed<boolean>({
            get: () => view.filter.values.value.expiring === true,
            // off unsets the key rather than storing false
            set: (value) => view.filter.set({ expiring: value ? true : null }),
        });

        const canDelete = usePermissionCheck({ name: PermissionName.SESSION_DELETE });
        const canReadUsers = usePermissionCheck({ name: PermissionName.USER_READ });
        const canReadClients = usePermissionCheck({ name: PermissionName.CLIENT_READ });

        const clientOptions = useClientFilterOptions({
            realmId: realmManagementId,
            enabled: canReadClients,
        });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SUBJECT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.AUTH_METHOD },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.USER_AGENT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SEEN_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.EXPIRES_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.MFA_AT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_CURRENT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_EXPIRING_SOON },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.USER,
                count: 1,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.CLIENT,
                count: 1,
            },
        ]);

        const subjectKindOptions = computed<FormOption[]>(() => [
            { value: 'user', label: translations.user },
            { value: 'client', label: translations.client },
        ]);

        const columns = computed<TableColumn<Session>[]>(() => withSortableColumns([
            {
                key: 'subject',
                label: translations.subject,
                headerClass: 'text-left',
                cellClass: 'text-left whitespace-nowrap',
            },
            {
                key: 'authMethod',
                label: translations.authMethod,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'ipAddress',
                label: translations.ipAddress,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'userAgent',
                label: translations.userAgent,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'seenAt',
                label: translations.seenAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'expiresAt',
                label: translations.expiresAt,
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
            ASessions,
            VCLink,
            canDelete,
            canReadClients,
            canReadUsers,
            clientOptions,
            columns,
            date,
            expiringSoon,
            handleDeleted: (entity: Session) => emit('deleted', entity),
            handleFailed: (e: Error) => emit('failed', e),
            query,
            sessionId,
            set: view.filter.set,
            subjectKindOptions,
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
        :component="ASessions"
        :query="query"
        :columns="columns"
        :placement="placement"
        @deleted="handleDeleted"
        @failed="handleFailed"
    >
        <template #header>
            <slot name="header" />
        </template>
        <template #cell-subject="{ row }">
            <VCIcon
                :name="row.subKind === 'client' ? 'fa6-solid:cube' : 'fa6-solid:user'"
                class="me-1 text-fg-muted"
            />
            <template v-if="row.userId">
                <VCLink
                    v-if="userTo && canReadUsers"
                    :to="userTo(row.userId)"
                >
                    {{ row.user?.name ?? row.sub }}
                </VCLink>
                <span
                    v-else
                    class="break-all"
                >{{ row.user?.name ?? row.sub }}</span>
            </template>
            <template v-else-if="row.clientId">
                <VCLink
                    v-if="clientTo && canReadClients"
                    :to="clientTo(row.clientId)"
                >
                    {{ row.client?.name ?? row.sub }}
                </VCLink>
                <span
                    v-else
                    class="break-all"
                >{{ row.client?.name ?? row.sub }}</span>
            </template>
            <span
                v-else
                class="font-mono"
            >{{ row.sub }}</span>
        </template>
        <template #cell-authMethod="{ row }">
            <span
                v-if="row.authMethod"
                class="font-mono"
            >{{ row.authMethod }}</span>
            <span v-else>&ndash;</span>
            <VCIcon
                v-if="row.mfaAt"
                name="fa6-solid:shield-halved"
                class="ms-1 text-success-600"
                :title="translations.mfaAt"
            />
        </template>
        <template #cell-userAgent="{ row }">
            <span :title="row.userAgent">{{ row.userAgent }}</span>
        </template>
        <template #cell-seenAt="{ row }">
            <VCTimeago
                v-if="row.seenAt"
                :datetime="row.seenAt"
            />
            <span v-else>&ndash;</span>
        </template>
        <template #cell-expiresAt="{ row }">
            <VCTimeago :datetime="row.expiresAt" />
        </template>
        <template #cell-options="{ row, deleted }">
            <VCButton
                v-if="recordTo"
                :as="VCLink"
                :to="recordTo(row)"
                :aria-label="translations.details"
                :title="translations.details"
                size="sm"
                color="primary"
                variant="outline"
            >
                <template #leading>
                    <VCIcon name="fa6-solid:bars" />
                </template>
            </VCButton>
            <span
                v-if="row.id === sessionId"
                class="ms-2 inline-flex items-center rounded-full bg-primary-600/10 px-2 py-0.5 text-xs font-medium text-primary-600"
            >
                {{ translations.sessionCurrent }}
            </span>
            <AEntityDelete
                v-else-if="!readOnly"
                :entity-id="row.id"
                entity-type="session"
                :with-text="false"
                :disabled="!canDelete"
                class="ms-2"
                @deleted="deleted"
                @failed="handleFailed"
            />
        </template>
        <template #filters>
            <VCFilterField :label="translations.subject">
                <VCFilterChoice
                    :model-value="values.kind"
                    :options="subjectKindOptions"
                    :label="translations.subject"
                    @update:model-value="set({ kind: $event })"
                />
            </VCFilterField>
            <VCFilterField
                v-if="clientOptions.length > 0"
                :label="translations.client"
            >
                <VCFilterSelect
                    :model-value="values.client"
                    :options="clientOptions"
                    :label="translations.client"
                    @update:model-value="set({ client: $event })"
                />
            </VCFilterField>
            <VCFilterField :label="translations.seenAt">
                <VCFormDateRange
                    v-model="date.range.value"
                    :presets="date.presets.value"
                    :from-label="date.labels.from"
                    :to-label="date.labels.to"
                    :presets-label="date.labels.presets"
                />
            </VCFilterField>
            <VCFormCheckbox
                v-model="expiringSoon"
                :label-content="translations.filterExpiringSoon"
            />
        </template>
    </AEntityDataView>
</template>
