<script setup lang="ts">
/** The AEvents list with its filter rail, search, sorting and URL state. */
import type { VNode } from 'vue';
import type { EntityCollectionViewBodySlotProps } from '../../entity-collection-view/types.ts';
import type { Event as EventEntity } from '@authup/core-kit';
import {
    EntityType,
    EventName,
    EventRefType,
    EventScope,
    PermissionName,
} from '@authup/core-kit';
import {
    injectStore,
    useEntityNameSearch,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import { AEvents } from './AEvents.ts';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import type { ICondition } from '@rapiq/core';
import { and, defineQuery, inArray } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { VCBadge } from '@vuecs/elements';
import type { StoreParam } from '@vuecs/core';
import { storeParam } from '@vuecs/core';
import type { FilterLayoutPlacement } from '@vuecs/filters';
import {
    VCFilterChoice,
    VCFilterField,
    VCFilterSearch,
    VCFilterSelect,
} from '@vuecs/filters';
import { VCFormDateRange, VCFormSelectSearch } from '@vuecs/forms';
import type { FormOption } from '@vuecs/forms';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { TableColumn } from '@vuecs/table';
import { withSortableColumns } from '@vuecs/table';
import { storeToRefs } from 'pinia';
import {
    computed,
    ref,
    useSlots,
    watch,
} from 'vue';
import { useEntityCollectionView } from '../../../composables/entity-collection-view/index.ts';
import {
    buildFilterDateConditions,
    buildFilterSearchCondition,
    buildFilterValueCondition,
    compactConditions,
} from '../../../composables/filter-condition/index.ts';
import { useClientFilterOptions, usePerformerSearchOptions } from '../../../composables/filter-options/index.ts';
import AEntityCard from '../../entity-collection-view/AEntityCard.vue';
import AEntityGrid from '../../entity-collection-view/AEntityGrid.vue';
import AEntityTable from '../../entity-collection-view/AEntityTable.vue';
import AEntityCollectionView from '../../entity-collection-view/AEntityCollectionView.vue';
import { useDateRangeFilter } from '../../entity-collection-view/date-range.ts';
import { buildEventSubjectCondition } from './subject.ts';
import type { EventInvolvement, EventSubject, EventViewField } from './types.ts';

const FIELD_KEYS = {
    search: ['q', 'in'],
    date: ['from', 'to'],
    involvement: ['involvement'],
    scope: ['scope'],
    event: ['event'],
    actor: ['actor'],
    performer: ['performer'],
    ref: ['ref'],
    client: ['client'],
} as const satisfies Record<EventViewField, readonly string[]>;

type FilterKey = (typeof FIELD_KEYS)[EventViewField][number];

const FIELDS = Object.keys(FIELD_KEYS) as EventViewField[];

const INVOLVEMENT_PARAM = storeParam.enum<EventInvolvement>(['changes', 'actions']);

// Raw strings except the involvement: a value filter keeps rapiq's negation
// and comma-list syntax.
type FilterSchema = { [K in Exclude<FilterKey, 'involvement'>]: StoreParam<string> } & {
    involvement: typeof INVOLVEMENT_PARAM,
};

/** The schema of the shown keys; a key left out is not read. */
function buildFilterSchema(keys: FilterKey[]) : FilterSchema {
    return Object.fromEntries(keys.map((key) => [
        key,
        key === 'involvement' ? INVOLVEMENT_PARAM : storeParam.string(),
    ])) as FilterSchema;
}

/** The event fields a search may target alone: each leads an index. */
const SEARCH_FIELDS = ['actorName', 'requestIpAddress'];

/** The event schema's sort allow-list, among the columns shown. */
const SORT_KEYS = ['createdAt'];

const props = withDefaults(defineProps<{
    /** A condition the view always applies, e.g. one record's activity. */
    filter?: ICondition,
    /**
     * The record whose activity the view lists. Without the `involvement`
     * field it lists the events referencing the record; with it, also the
     * events the record performed, narrowed by that field.
     */
    subject?: EventSubject,
    /** The details link of a row; without it the row has none. */
    recordTo?: (row: EventEntity) => string | undefined,
    /**
     * The panel's fields; a field left out is neither shown nor read.
     * Read once: they shape the view's filter state, so a change needs a
     * remount (`:key`).
     */
    fields?: EventViewField[],
    placement?: FilterLayoutPlacement,
    /**
     * Narrow the list to the managed realm and global events, like every
     * other collection page. Off by default, since an embedded view is
     * usually pinned to one subject by `filter` already.
     */
    realmScoped?: boolean,
}>(), {
    filter: undefined,
    subject: undefined,
    recordTo: undefined,
    fields: undefined,
    placement: 'right',
    realmScoped: false,
});

const emit = defineEmits<{
    failed: [error: Error],
}>();

defineSlots<{
    header?: () => VNode[],
    /** Replaces the table: draws the page itself. */
    body?: (props: EntityCollectionViewBodySlotProps<EventEntity>) => VNode[],
}>();

const slots = useSlots();

const store = injectStore();
const { realmManagementId } = storeToRefs(store);

// The involvement field narrows a subject's activity: without a
// subject (the events collection) there is nothing to narrow.
const fields = new Set<EventViewField>((props.fields ?? FIELDS).filter((field) => field !== 'involvement' || !!props.subject));
const shows = Object.fromEntries(FIELDS.map((field) => [field, fields.has(field)])) as Record<EventViewField, boolean>;
const keys = FIELDS
    .filter((field) => shows[field])
    .flatMap((field) => [...FIELD_KEYS[field]]) as FilterKey[];

const view = useEntityCollectionView({
    filters: buildFilterSchema(keys),
    sort: { allowed: SORT_KEYS, fallback: [{ key: 'createdAt', direction: 'desc' }] },
    // a body the embedder draws offers no presentation to switch between
    presentations: slots.body ? ['table'] : ['table', 'grid'],
});

const searchEntityNames = useEntityNameSearch();

const involvement = computed<EventInvolvement | undefined>(() => (shows.involvement ?
    view.filter.values.value.involvement :
    undefined));

// The subject performed its actions itself, so who performed them is
// no filter there; a reference type narrows the actions only, since
// every change references the subject.
const actorApplies = computed(() => shows.actor && involvement.value !== 'actions');
const refApplies = computed(() => shows.ref && (!shows.involvement || involvement.value === 'actions'));

// The performer narrows by id, so it only applies once the actor type
// names the kind of identity it is.
const performerType = computed<'user' | 'client' | undefined>(() => {
    const { actor } = view.filter.values.value;

    return shows.performer && actorApplies.value && (actor === 'user' || actor === 'client') ? actor : undefined;
});

const setInvolvement = (input: string | undefined) => {
    const value = INVOLVEMENT_PARAM.parse(input ?? '');

    view.filter.set(value === 'actions' ?
        {
            involvement: value,
            actor: undefined,
            performer: undefined,
        } :
        { involvement: value, ref: undefined });
};


const query = computed(() => {
    const values = view.filter.values.value;

    const conditions = compactConditions([
        props.filter,
        props.subject ?
            buildEventSubjectCondition(props.subject, shows.involvement ? involvement.value : 'changes') :
            undefined,
        props.realmScoped ?
            inArray('realmId', [realmManagementId.value ?? null, null]) :
            undefined,
        shows.search ?
            buildFilterSearchCondition({
                type: EntityType.EVENT,
                text: values.q,
                field: values.in,
                fields: SEARCH_FIELDS,
                names: searchEntityNames,
            }) :
            undefined,
        ...(shows.date ? buildFilterDateConditions('createdAt', values.from, values.to) : []),
        shows.scope ? buildFilterValueCondition('scope', values.scope) : undefined,
        shows.event ? buildFilterValueCondition('name', values.event) : undefined,
        actorApplies.value ? buildFilterValueCondition('actorType', values.actor) : undefined,
        performerType.value ? buildFilterValueCondition('actorId', values.performer) : undefined,
        refApplies.value ? buildFilterValueCondition('refType', values.ref) : undefined,
        shows.client ? buildFilterValueCondition('clientId', values.client) : undefined,
    ]);

    return defineQuery<EventEntity>({
        sorts: view.sorts.value,
        ...(conditions.length > 0 ? { filters: conditions.length === 1 ? conditions[0] : and(...conditions) } : {}),
    });
});

const date = useDateRangeFilter(view.filter);

const canReadClients = usePermissionCheck({ name: PermissionName.CLIENT_READ });
const clientOptions = useClientFilterOptions({
    realmId: realmManagementId,
    enabled: () => shows.client && canReadClients.value,
});

const canReadUsers = usePermissionCheck({ name: PermissionName.USER_READ });
const canReadPerformers = computed(() => (performerType.value === 'user' ?
    canReadUsers.value :
    canReadClients.value));

const performerTerm = ref('');

watch(performerType, () => {
    performerTerm.value = '';
});

const setPerformerTerm = (value: string | null | undefined) => {
    performerTerm.value = value ?? '';
};

const { options: performerOptions, busy: performerBusy } = usePerformerSearchOptions({
    type: performerType,
    term: performerTerm,
    selected: () => view.filter.values.value.performer || undefined,
    enabled: canReadPerformers,
});

const translateEntityName = useEntityNameTranslator();
const eventLabel = (row: Pick<EventEntity, 'name'>) => translateEntityName(EntityType.EVENT, row as EventEntity);

const translations = useTranslations([
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REF },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ACTOR },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.PERFORMED_BY },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
    { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SCOPE },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_CHANGES },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_ACTIONS },
    { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_ANY },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.ACTIVITY },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.SEARCH },
    { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.LOADING },
    {
        namespace: TranslatorTranslationNamespace.ENTITY,
        key: TranslatorTranslationEntityKey.EVENT,
        count: 1,
    },
    {
        namespace: TranslatorTranslationNamespace.ENTITY,
        key: TranslatorTranslationEntityKey.CLIENT,
        count: 1,
    },
    {
        namespace: TranslatorTranslationNamespace.ENTITY,
        key: TranslatorTranslationEntityKey.USER,
        count: 1,
    },
    {
        namespace: TranslatorTranslationNamespace.ENTITY,
        key: TranslatorTranslationEntityKey.SESSION,
        count: 1,
    },
    {
        namespace: TranslatorTranslationNamespace.ENTITY,
        key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT,
        count: 1,
    },
]);

const searchFields = computed<FormOption[]>(() => [
    { value: 'actorName', label: translations.actor },
    { value: 'requestIpAddress', label: translations.ipAddress },
]);

const scopeOptions : FormOption[] = Object.values(EventScope)
    .map((value) => ({ value, label: value }));

const eventOptions = computed<FormOption[]>(() => Object.values(EventName)
    .map((value) => ({ value, label: eventLabel({ name: value }) }))
    .sort((a, b) => a.label.localeCompare(b.label)));

const involvementOptions = computed<FormOption[]>(() => [
    { value: 'changes', label: translations.activityChanges },
    { value: 'actions', label: translations.activityActions },
]);

const actorOptions = computed<FormOption[]>(() => [
    { value: 'user', label: translations.user },
    { value: 'client', label: translations.client },
]);

const refOptions = computed<FormOption[]>(() => [
    { value: EventRefType.SESSION, label: translations.session },
    { value: EventRefType.USER, label: translations.user },
    { value: EventRefType.CLIENT, label: translations.client },
    { value: EventRefType.USER_AUTHENTICATOR, label: EventRefType.USER_AUTHENTICATOR },
    { value: EventRefType.IDENTITY_PROVIDER_ACCOUNT, label: translations.identityProviderAccount },
]);

const columns = computed<TableColumn<EventEntity>[]>(() => withSortableColumns([
    {
        key: 'name',
        label: translations.name,
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    {
        key: 'ref',
        label: translations.ref,
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    {
        key: 'actor',
        label: translations.actor,
        headerClass: 'text-left',
        cellClass: 'text-left',
    },
    {
        key: 'requestIpAddress',
        label: translations.ipAddress,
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
], SORT_KEYS));

const shortenId = (id: string) => (id.length > 8 ? `${id.slice(0, 8)}…` : id);

const { values } = view.filter;
const { set } = view.filter;
const handleFailed = (e: Error) => emit('failed', e);
</script>
<template>
    <AEntityCollectionView
        :view="view"
        :realtime="!filter && !subject"
        :component="AEvents"
        :query="query"
        :placement="placement"
        @failed="handleFailed"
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
                <template #item="{ row }">
                    <AEntityCard
                        :title="eventLabel(row)"
                        :subtitle="row.actorName ?? row.actorId ?? undefined"
                    >
                        <template #aside>
                            <VCBadge
                                color="neutral"
                                variant="soft"
                            >
                                {{ row.scope }}
                            </VCBadge>
                        </template>
                        <dt>{{ translations.ref }}</dt>
                        <dd>
                            <template v-if="row.refType">
                                {{ row.refType }}
                                <span
                                    v-if="row.refId"
                                    class="font-mono"
                                    :title="row.refId"
                                >{{ shortenId(row.refId) }}</span>
                            </template>
                            <span v-else>&ndash;</span>
                        </dd>
                        <dt>{{ translations.ipAddress }}</dt>
                        <dd>
                            <span v-if="row.requestIpAddress">{{ row.requestIpAddress }}</span>
                            <span v-else>&ndash;</span>
                        </dd>
                        <dt>{{ translations.createdAt }}</dt>
                        <dd><VCTimeago :datetime="row.createdAt" /></dd>
                        <template
                            v-if="recordTo?.(row)"
                            #actions
                        >
                            <VCButton
                                :as="VCLink"
                                :to="recordTo(row)!"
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
                <template #cell-name="{ row }">
                    <div class="leading-tight">
                        {{ eventLabel(row) }}
                        <div class="text-xs text-fg-muted">
                            {{ row.scope }}.{{ row.name }}
                        </div>
                    </div>
                </template>
                <template #cell-ref="{ row }">
                    <div
                        v-if="row.refType"
                        class="leading-tight"
                    >
                        {{ row.refType }}
                        <div
                            v-if="row.refId"
                            class="text-xs text-fg-muted font-mono"
                            :title="row.refId"
                        >
                            {{ shortenId(row.refId) }}
                        </div>
                    </div>
                    <span v-else>&ndash;</span>
                </template>
                <template #cell-actor="{ row }">
                    <div
                        v-if="row.actorName || row.actorId"
                        class="leading-tight"
                    >
                        {{ row.actorName ?? row.actorId }}
                        <div
                            v-if="row.actorType"
                            class="text-xs text-fg-muted"
                        >
                            {{ row.actorType }}
                        </div>
                    </div>
                    <span v-else>&ndash;</span>
                </template>
                <template #cell-requestIpAddress="{ row }">
                    <span v-if="row.requestIpAddress">{{ row.requestIpAddress }}</span>
                    <span v-else>&ndash;</span>
                </template>
                <template #cell-createdAt="{ row }">
                    <VCTimeago :datetime="row.createdAt" />
                </template>
                <template #cell-options="{ row }">
                    <VCButton
                        v-if="recordTo?.(row)"
                        :as="VCLink"
                        :to="recordTo(row)!"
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
                </template>
            </AEntityTable>
        </template>
        <template #filters>
            <VCFilterSearch
                v-if="shows.search"
                :model-value="values.q"
                :field="values.in"
                :fields="searchFields"
                :default-field-label="translations.event"
                @update:model-value="set({ q: $event })"
                @update:field="set({ in: $event })"
            />
            <VCFilterField
                v-if="shows.date"
                :label="translations.createdAt"
            >
                <VCFormDateRange
                    v-model="date.range.value"
                    :presets="date.presets.value"
                    :from-label="date.labels.from"
                    :to-label="date.labels.to"
                    :presets-label="date.labels.presets"
                />
            </VCFilterField>
            <VCFilterField
                v-if="shows.involvement"
                :label="translations.activity"
            >
                <VCFilterChoice
                    :model-value="values.involvement"
                    :options="involvementOptions"
                    :label="translations.activity"
                    @update:model-value="setInvolvement"
                />
            </VCFilterField>
            <VCFilterField
                v-if="shows.scope"
                :label="translations.scope"
            >
                <VCFilterChoice
                    multiple
                    v-bind="view.filter.bind('scope')"
                    :options="scopeOptions"
                    :label="translations.scope"
                />
            </VCFilterField>
            <VCFilterField
                v-if="shows.event"
                :label="translations.event"
            >
                <VCFilterSelect
                    v-bind="view.filter.bind('event')"
                    :options="eventOptions"
                    :label="translations.event"
                />
            </VCFilterField>
            <VCFilterField
                v-if="actorApplies"
                :label="translations.actor"
            >
                <VCFilterChoice
                    :model-value="values.actor"
                    :options="actorOptions"
                    :label="translations.actor"
                    @update:model-value="set({ actor: $event, performer: undefined })"
                />
            </VCFilterField>
            <VCFilterField
                v-if="performerType && (canReadPerformers || values.performer)"
                :label="translations.performedBy"
            >
                <!-- remote: the typed term arrives debounced, the matches come from the server -->
                <!-- keyed by the type: another type starts with an empty input -->
                <VCFormSelectSearch
                    :key="performerType"
                    :model-value="values.performer ?? null"
                    :options="performerOptions"
                    :busy="performerBusy"
                    :busy-content="translations.loading"
                    :placeholder="translations.search"
                    :aria-label="translations.performedBy"
                    :clear-label="translations.filterAny"
                    clearable
                    remote
                    data-performer-search
                    @update:search="setPerformerTerm"
                    @update:model-value="set({ performer: typeof $event === 'string' && $event ? $event : undefined })"
                />
            </VCFilterField>
            <VCFilterField
                v-if="refApplies"
                :label="translations.ref"
            >
                <VCFilterSelect
                    multiple
                    v-bind="view.filter.bind('ref')"
                    :options="refOptions"
                    :label="translations.ref"
                />
            </VCFilterField>
            <VCFilterField
                v-if="shows.client && clientOptions.length > 0"
                :label="translations.client"
            >
                <VCFilterSelect
                    v-bind="view.filter.bind('client')"
                    :options="clientOptions"
                    :label="translations.client"
                />
            </VCFilterField>
        </template>
    </AEntityCollectionView>
</template>
