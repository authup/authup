<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import {
    injectHTTPClient,
    useTranslations,
} from '@authup/client-web-kit';
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { VCLink } from '@vuecs/link';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import {
    computed,
    defineComponent,
    ref,
    watch,
} from 'vue';
import { injectRecordLinkResolver } from '../../../composables/record-link/index.ts';
import { describeUserAgent } from '../../../core/user-agent.ts';
import { AFormSection } from '../../utility/form-section/index.ts';
import { buildEventReferenceKey, listEventReferences, loadEventReferenceNames } from './references.ts';
import type { EventReference, EventReferenceNames } from './types.ts';

const ENTITY_LABEL_KEYS = new Set<string>(Object.values(TranslatorTranslationEntityKey));

// A section's facts: label over value, columns lined up across sections.
// Upstream: tada5hi/vuecs#1826 (local class list until @vuecs/elements ships VCDescriptionList)
const FACTS_CLASS = [
    'a-form-section-full grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3 text-sm',
    '[&_dt]:text-xs [&_dt]:text-fg-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere]',
];

type Change = {
    field: string,
    previous: string,
    next: string
};

function formatValue(value: unknown) : string {
    if (value === undefined) {
        return '–';
    }

    return typeof value === 'string' ? value : JSON.stringify(value);
}

/** The changes an entity update recorded: `data.diff`, one entry per field. */
function readChanges(data: unknown) : Change[] {
    if (!data || typeof data !== 'object') {
        return [];
    }

    const { diff } = data as { diff?: unknown };

    if (!diff || typeof diff !== 'object') {
        return [];
    }

    return Object.entries(diff as Record<string, { previous?: unknown, next?: unknown }>)
        .map(([field, entry]) => ({
            field,
            previous: formatValue(entry?.previous),
            next: formatValue(entry?.next),
        }));
}

/**
 * An event: what happened to which records, who did it and from where. The
 * referenced records are named where the viewer may read them and linked
 * through the record link resolver. A host that needs the names itself (a
 * heading) loads them with `loadEventReferenceNames` and passes them in;
 * without them the component loads its own.
 */
export default defineComponent({
    components: {
        AFormSection,
        VCLink,
        VCTimeago,
    },
    props: {
        entity: {
            type: Object as PropType<EventEntity>,
            required: true,
        },
        names: {
            type: Object as PropType<EventReferenceNames>,
            default: undefined,
        },
    },
    setup(props) {
        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.REQUEST },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.DATA },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.APPLICATION },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ACTOR },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.TYPE },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ID },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.EVENT,
                count: 1,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SESSION,
                count: 1,
            },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.ACTIVITY_CHANGES },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_DEVICE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_SECTION_CHANGES_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_SECTION_REFERENCES },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_SECTION_REFERENCES_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_SECTION_EVENT_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_SECTION_ACTOR_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_SECTION_REQUEST_HINT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_CHANGE_FIELD },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_CHANGE_BEFORE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_CHANGE_AFTER },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.EVENT_KEPT_UNTIL },
        ]);

        // The entity nouns a reference may carry, by their key.
        const entityLabels = useTranslations(Object.values(TranslatorTranslationEntityKey).map((key) => ({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key,
            count: 1,
        }))) as Record<string, string>;

        const httpClient = injectHTTPClient();
        const resolveLink = injectRecordLinkResolver();

        // Loaded here only when the host passes no names.
        const loaded = ref<EventReferenceNames>({ names: {}, unreadable: {} });
        const resolved = computed(() => props.names ?? loaded.value);

        const references = computed<EventReference[]>(() => listEventReferences(props.entity).map((row) => {
            const key = buildEventReferenceKey(row.type, row.id);

            return {
                ...row,
                label: ENTITY_LABEL_KEYS.has(row.type) ? entityLabels[row.type] ?? row.type : row.type,
                name: resolved.value.names[key],
                // a record the viewer may not read is named by its id, not linked
                to: resolved.value.unreadable[key] ? undefined : resolveLink(row.type as `${EntityType}`, row.id),
            };
        }));

        // Only the newest lookup may store its names: an older one for the
        // same event can settle after it.
        let lookup = 0;

        watch(() => [
            listEventReferences(props.entity).map((row) => buildEventReferenceKey(row.type, row.id)).join(','),
            props.names,
        ] as const, async ([, names]) => {
            lookup += 1;

            if (names) {
                return;
            }

            const current = lookup;

            loaded.value = { names: {}, unreadable: {} };

            const output = await loadEventReferenceNames(httpClient, props.entity);

            if (current === lookup) {
                loaded.value = output;
            }
        }, { immediate: true });

        const actorTo = computed(() => {
            const { actorId, actorType } = props.entity;

            return actorId && actorType ? resolveLink(actorType as `${EntityType}`, actorId) : undefined;
        });

        const sessionTo = computed(() => resolveLink(EntityType.SESSION, props.entity.sessionId));
        const clientTo = computed(() => resolveLink(EntityType.CLIENT, props.entity.clientId));

        const changes = computed(() => readChanges(props.entity.data));

        const dataFormatted = computed(() => (props.entity.data ? JSON.stringify(props.entity.data, null, 2) : null));

        return {
            actorTo,
            changes,
            clientTo,
            dataFormatted,
            device: computed(() => describeUserAgent(props.entity.requestUserAgent)),
            factsClass: FACTS_CLASS,
            references,
            sessionTo,
            translations,
        };
    },
});
</script>
<template>
    <div>
        <AFormSection
            v-if="references.length > 0"
            :title="translations.eventSectionReferences"
            :description="translations.eventSectionReferencesHint"
        >
            <ul
                class="a-form-section-full flex flex-wrap gap-2"
                data-event-references
            >
                <li
                    v-for="reference in references"
                    :key="`${reference.type}:${reference.id}`"
                    class="inline-flex items-center gap-1.5 rounded border border-border px-2.5 py-1 text-sm"
                >
                    <span class="text-xs text-fg-muted">{{ reference.label }}</span>
                    <VCLink
                        v-if="reference.to"
                        :to="reference.to"
                        :class="{ 'font-mono text-xs': !reference.name }"
                    >
                        {{ reference.name ?? reference.id }}
                    </VCLink>
                    <span
                        v-else
                        :class="{ 'font-mono text-xs': !reference.name }"
                    >{{ reference.name ?? reference.id }}</span>
                </li>
            </ul>
        </AFormSection>
        <AFormSection
            :title="translations.event"
            :description="translations.eventSectionEventHint"
        >
            <dl :class="factsClass">
                <div>
                    <dt>{{ translations.name }}</dt>
                    <dd class="font-mono">
                        {{ entity.scope }}.{{ entity.name }}
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.createdAt }}</dt>
                    <dd><VCTimeago :datetime="entity.createdAt" /></dd>
                </div>
                <div>
                    <dt>{{ translations.eventKeptUntil }}</dt>
                    <dd>
                        <VCTimeago
                            v-if="entity.expiring && entity.expiresAt"
                            :datetime="entity.expiresAt"
                        />
                        <span v-else>&ndash;</span>
                    </dd>
                </div>
                <div class="sm:col-span-2">
                    <dt>{{ translations.id }}</dt>
                    <dd class="font-mono">
                        {{ entity.id }}
                    </dd>
                </div>
            </dl>
        </AFormSection>
        <AFormSection
            :title="translations.actor"
            :description="translations.eventSectionActorHint"
        >
            <dl
                :class="factsClass"
                data-event-actor
            >
                <div>
                    <dt>{{ translations.actor }}</dt>
                    <dd>
                        <VCLink
                            v-if="actorTo"
                            :to="actorTo"
                        >
                            {{ entity.actorName ?? entity.actorId }}
                        </VCLink>
                        <span v-else>{{ entity.actorName ?? entity.actorId ?? '–' }}</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.type }}</dt>
                    <dd>{{ entity.actorType ?? '–' }}</dd>
                </div>
                <div class="sm:col-span-2">
                    <dt>{{ translations.session }}</dt>
                    <dd>
                        <VCLink
                            v-if="sessionTo"
                            :to="sessionTo"
                            class="font-mono"
                        >
                            {{ entity.sessionId }}
                        </VCLink>
                        <span
                            v-else
                            class="font-mono"
                        >{{ entity.sessionId ?? '–' }}</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.application }}</dt>
                    <dd>
                        <VCLink
                            v-if="clientTo"
                            :to="clientTo"
                            class="font-mono"
                        >
                            {{ entity.clientId }}
                        </VCLink>
                        <span
                            v-else
                            class="font-mono"
                        >{{ entity.clientId ?? '–' }}</span>
                    </dd>
                </div>
            </dl>
        </AFormSection>
        <AFormSection
            :title="translations.request"
            :description="translations.eventSectionRequestHint"
        >
            <dl
                :class="factsClass"
                data-event-request
            >
                <div class="sm:col-span-2">
                    <dt>{{ translations.request }}</dt>
                    <dd class="font-mono">
                        {{ entity.requestPath ? `${entity.requestMethod ?? ''} ${entity.requestPath}`.trim() : '–' }}
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.ipAddress }}</dt>
                    <dd class="font-mono">
                        {{ entity.requestIpAddress ?? '–' }}
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.sessionDevice }}</dt>
                    <dd
                        :title="entity.requestUserAgent ?? undefined"
                        data-event-device
                    >
                        {{ device ?? entity.requestUserAgent ?? '–' }}
                    </dd>
                </div>
            </dl>
        </AFormSection>
        <AFormSection
            v-if="changes.length > 0"
            :title="translations.activityChanges"
            :description="translations.eventSectionChangesHint"
        >
            <div
                class="a-form-section-full overflow-x-auto"
                data-event-changes
            >
                <table class="w-full text-sm">
                    <thead>
                        <tr class="text-left text-xs text-fg-muted">
                            <th class="py-1 pe-4 font-semibold">
                                {{ translations.eventChangeField }}
                            </th>
                            <th class="py-1 pe-4 font-semibold">
                                {{ translations.eventChangeBefore }}
                            </th>
                            <th class="py-1 font-semibold">
                                {{ translations.eventChangeAfter }}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="change in changes"
                            :key="change.field"
                            class="border-t border-border align-top"
                        >
                            <td class="py-1.5 pe-4 font-mono">
                                {{ change.field }}
                            </td>
                            <td class="py-1.5 pe-4 font-mono text-error-600 [overflow-wrap:anywhere]">
                                {{ change.previous }}
                            </td>
                            <td class="py-1.5 font-mono text-success-600 [overflow-wrap:anywhere]">
                                {{ change.next }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </AFormSection>
        <details
            v-if="dataFormatted"
            class="mt-4"
        >
            <summary class="cursor-pointer text-sm text-fg-muted">
                {{ translations.data }}
            </summary>
            <pre class="mt-2 text-xs bg-bg-muted rounded p-3 overflow-x-auto">{{ dataFormatted }}</pre>
        </details>
    </div>
</template>
