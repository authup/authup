<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    injectHTTPClient,
    injectStore,
    injectTranslatorLocale,
    usePermissionCheck,
    useTranslation,
    useTranslations,
} from '@authup/client-web-kit';
import type { EntityStatsQuery, EventStatsMeta } from '@authup/core-http-kit';
import { EntityDefaultEventName, EventScope, PermissionName } from '@authup/core-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { VCStatCard } from '@vuecs/elements';
import { storeToRefs } from 'pinia';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import type {
    EntityEventStatsLoadFn,
    EntityEventStatsResponse,
    EntityStatsLoadFn,
    EntityStatsWindow,
    StatsWindowCoverage,
} from '../composables/index.ts';
import {
    ENTITY_STATS_WINDOWS,
    isStatsWindowCovered,
    useEntityStats,
} from '../composables/index.ts';
import StatsWindowSwitch from './StatsWindowSwitch.vue';

type Box = {
    key: string,
    label: string,
    value: string,
    hint: string,
};

// The boxes above an entity list: its total, and how many of its rows the
// audit log saw created, updated and deleted over the chosen window. The
// entity-CRUD audit rows live `eventLogEntityRetentionDays` (7 by default)
// and updates and deletions exist nowhere else, so a window past that
// retention is disabled rather than undercounted. They
// follow the realm switcher, not the list's folder or search: an audit row
// carries its owner realm and nothing else of the list's scope. The three
// operation boxes need event_read and are dropped without it, since a reader
// without the permission is answered its own rows only.
export default defineComponent({
    components: { StatsWindowSwitch, VCStatCard },
    props: {
        /**
         * The entity type, the audit rows' `refType`.
         */
        type: {
            type: String,
            required: true,
        },
        /**
         * The entity's own statistic, for the total.
         */
        load: {
            type: Function as PropType<EntityStatsLoadFn>,
            required: true,
        },
        /**
         * `false` for an entity whose writes leave no audit rows (sessions).
         */
        audited: {
            type: Boolean,
            default: true,
        },
        /**
         * `false` for an entity without an owner realm column (realms).
         */
        realmScoped: {
            type: Boolean,
            default: true,
        },
        /**
         * The event read behind the operation boxes, for an app that keeps
         * its events elsewhere. Rows are counted by their `name`. default:
         * the events of the injected Authup client
         */
        loadEvents: {
            type: Function as PropType<EntityEventStatsLoadFn>,
            default: undefined,
        },
        /**
         * Merged over the filters of the event read: the entity scope, `type`
         * as the `refType`, and the realm.
         */
        eventFilters: {
            type: Object as PropType<Record<string, unknown>>,
            default: undefined,
        },
        /**
         * The event names each operation box counts, where they are not
         * `created`, `updated` and `deleted`.
         */
        eventNames: {
            type: Object as PropType<Partial<Record<`${EntityDefaultEventName}`, string>>>,
            default: undefined,
        },
        /**
         * How far back the events reach, read from the meta of the answer.
         * default: the retention and rollups Authup reports
         */
        eventCoverage: {
            type: Function as PropType<(meta: EntityEventStatsResponse['meta']) => StatsWindowCoverage>,
            default: ({ entityRetentionDays, entityAggregateFrom }: Partial<EventStatsMeta>) => ({
                retentionDays: entityRetentionDays ?? 0,
                aggregateFrom: entityAggregateFrom,
            }),
        },
        /**
         * The permission the operation boxes need.
         */
        eventPermission: {
            type: String,
            default: PermissionName.EVENT_READ,
        },
    },
    setup(props) {
        const client = injectHTTPClient();
        const store = injectStore();
        const { realmManagementId } = storeToRefs(store);
        const locale = injectTranslatorLocale();

        const mayReadEvents = usePermissionCheck(() => ({ name: props.eventPermission }));
        const canReadEvents = computed(() => props.audited && mayReadEvents.value);

        const window = ref<EntityStatsWindow>('7d');
        const windowEntry = computed(() => ENTITY_STATS_WINDOWS[window.value]);

        const realmFilter = () : Record<string, unknown> => (props.realmScoped ?
            { realmId: [realmManagementId.value ?? null, null] } :
            {});

        const totalStats = useEntityStats({
            load: (query) => props.load(query),
            filters: () => realmFilter() as EntityStatsQuery['filters'],
            // the total ignores the window, so it never reloads on a switch
            window: ENTITY_STATS_WINDOWS['7d'],
        });

        const eventStats = useEntityStats<EntityEventStatsResponse>({
            load: (query) => (props.loadEvents ?
                props.loadEvents(query) :
                client.event.getStats(query)),
            filters: () => ({
                scope: EventScope.ENTITY,
                refType: props.type,
                ...realmFilter(),
                ...props.eventFilters,
            }) as EntityStatsQuery['filters'],
            window: windowEntry,
            groups: ['name'],
            paused: () => !canReadEvents.value,
        });

        const numberFormat = computed(() => new Intl.NumberFormat(locale.value));

        const countOf = (operation: `${EntityDefaultEventName}`) : number => {
            const name = props.eventNames?.[operation] ?? operation;
            const data = eventStats.response.value?.data ?? [];

            return data
                .filter((row) => row.name === name)
                .reduce((sum, row) => sum + row.count, 0);
        };

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_TOTAL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_CREATED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_UPDATED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_DELETED },
        ]);

        // the window line under each box, as the dashboard tiles carry it
        const inDays = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ACTIVITY_IN_DAYS,
            data: { days: computed(() => windowEntry.value.days) },
        });
        const inHours = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ACTIVITY_IN_HOURS,
            data: { hours: computed(() => windowEntry.value.days * 24) },
        });
        const allTime = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ACTIVITY_ALL_TIME,
        });
        const windowHint = computed(() => (windowEntry.value.unit === 'hour' ?
            inHours.value :
            inDays.value));

        const coverage = computed<StatsWindowCoverage>(() => (eventStats.response.value ?
            props.eventCoverage(eventStats.response.value.meta) :
            { retentionDays: 0 }));
        const retentionDays = computed(() => coverage.value.retentionDays);

        // the events may reach back less far than the selected window
        watch(coverage, (value) => {
            const now = new Date();
            const isCovered = (key: EntityStatsWindow) => isStatsWindowCovered(ENTITY_STATS_WINDOWS[key], value, now);

            if (isCovered(window.value)) {
                return;
            }

            const longest = (Object.keys(ENTITY_STATS_WINDOWS) as EntityStatsWindow[]).findLast(isCovered);

            if (longest) {
                window.value = longest;
            }
        });

        const retentionTitle = useTranslation({
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.STATS_WINDOW_RETAINED,
            data: { days: retentionDays },
        });

        const boxes = computed<Box[]>(() => {
            const output : Box[] = [];

            if (totalStats.response.value && !totalStats.forbidden.value) {
                output.push({
                    key: 'total',
                    label: translations.activityTotal,
                    value: numberFormat.value.format(totalStats.response.value.meta.total),
                    hint: allTime.value,
                });
            }

            if (canReadEvents.value && eventStats.response.value && !eventStats.forbidden.value) {
                output.push(
                    {
                        key: EntityDefaultEventName.CREATED,
                        label: translations.activityCreated,
                        value: numberFormat.value.format(countOf(EntityDefaultEventName.CREATED)),
                        hint: windowHint.value,
                    },
                    {
                        key: EntityDefaultEventName.UPDATED,
                        label: translations.activityUpdated,
                        value: numberFormat.value.format(countOf(EntityDefaultEventName.UPDATED)),
                        hint: windowHint.value,
                    },
                    {
                        key: EntityDefaultEventName.DELETED,
                        label: translations.activityDeleted,
                        value: numberFormat.value.format(countOf(EntityDefaultEventName.DELETED)),
                        hint: windowHint.value,
                    },
                );
            }

            return output;
        });

        const busy = computed(() => totalStats.busy.value || eventStats.busy.value);
        const hasOperations = computed(() => boxes.value.length > 1);

        return {
            boxes,
            busy,
            hasOperations,
            coverage,
            retentionTitle,
            window,
        };
    },
});
</script>
<template>
    <!-- the aside renders at once: it does not wait for the stats -->
    <div
        v-if="boxes.length > 0 || $slots.aside"
        class="mb-3 transition-opacity"
        :class="{ 'opacity-60': busy }"
    >
        <div
            v-if="hasOperations || $slots.aside"
            class="mb-2 flex flex-wrap items-center justify-between gap-2"
        >
            <StatsWindowSwitch
                v-if="hasOperations"
                v-model="window"
                :coverage="coverage"
                :disabled-title="retentionTitle"
            />
            <div class="ms-auto">
                <slot name="aside" />
            </div>
        </div>
        <div
            v-if="boxes.length > 0"
            class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
            <VCStatCard
                v-for="box in boxes"
                :key="box.key"
                :label="box.label"
                :value="box.value"
                :subtitle="box.hint"
            />
        </div>
    </div>
</template>
