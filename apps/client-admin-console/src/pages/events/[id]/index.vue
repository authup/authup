<script lang="ts">
import type { ClientEntityAPIKey } from '@authup/core-http-kit';
import { pickEntityAPI } from '@authup/core-http-kit';
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import { AFormSection } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { buildEntityBreadcrumb, useSectionBreadcrumb } from '../../../composables/breadcrumb.ts';
import { useRecordLink } from '../../../composables/record-link.ts';
import { describeUserAgent } from '../../../composables/user-agent.ts';
import { LayoutSection } from '../../../config/layout/index.ts';

/** The record types an event can reference that have a page of their own. */
const RECORD_SECTIONS : Partial<Record<string, LayoutSection>> = {
    [EntityType.CLIENT]: LayoutSection.CLIENTS,
    [EntityType.IDENTITY_PROVIDER]: LayoutSection.IDENTITY_PROVIDERS,
    [EntityType.KEY]: LayoutSection.KEYS,
    [EntityType.PATH]: LayoutSection.PATHS,
    [EntityType.PERMISSION]: LayoutSection.PERMISSIONS,
    [EntityType.POLICY]: LayoutSection.POLICIES,
    [EntityType.REALM]: LayoutSection.REALMS,
    [EntityType.ROLE]: LayoutSection.ROLES,
    [EntityType.SCOPE]: LayoutSection.SCOPES,
    [EntityType.SESSION]: LayoutSection.SESSIONS,
    [EntityType.TRUST_ANCHOR]: LayoutSection.TRUST_ANCHORS,
    [EntityType.USER]: LayoutSection.USERS,
};

const ENTITY_LABEL_KEYS = new Set<string>(Object.values(TranslatorTranslationEntityKey));

// A section's facts: label over value, columns lined up across sections.
const FACTS_CLASS = [
    'a-form-section-full grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3 text-sm',
    '[&_dt]:text-xs [&_dt]:text-fg-muted [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere]',
];

type Reference = {
    type: string,
    id: string,
    label: string,
    name?: string,
    to?: string
};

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
 * referenced records are named and linked where the actor may read them.
 */
export default defineComponent({
    components: {
        AFormSection,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const route = useRoute();
        const router = useRouter();

        // Resolves through inject(), so it has to run before the record fetch
        // below is awaited.
        const breadcrumbBase = useSectionBreadcrumb(LayoutSection.EVENTS);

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
        const translateEntityName = useEntityNameTranslator();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<EventEntity | null> = ref(null);
        const names = ref<Record<string, string>>({});
        // records whose read was refused: named by id, not linked
        const unreadable = ref<Record<string, true>>({});

        // Resolves permissions through inject(): before the first await.
        const recordLink = useRecordLink([...new Set(Object.values(RECORD_SECTIONS))] as LayoutSection[]);

        const id = route.params.id as string;

        try {
            const [record, listed] = await Promise.all([
                httpClient.event.getOne(id),
                // the record read includes no relation; the list read does
                httpClient.event
                    .getMany({
                        filters: { id },
                        relations: ['references'],
                        pagination: { limit: 1 },
                    })
                    .catch(() => null),
            ]);

            entity = ref({ ...record.data, references: listed?.data[0]?.references ?? [] });
        } catch {
            // only while the visitor is still on this event
            if (route.params.id === id) {
                await router.replace({ path: '/events' });
            }
        }

        const references = computed<Reference[]>(() => {
            const { value } = entity;

            if (!value) {
                return [];
            }

            const rows = [
                ...(value.refType && value.refId ? [{ refType: value.refType, refId: value.refId }] : []),
                ...(value.references ?? []),
            ];

            const seen = new Set<string>();

            return rows
                .filter((row) => {
                    const key = `${row.refType}:${row.refId}`;

                    if (seen.has(key)) {
                        return false;
                    }

                    seen.add(key);

                    return true;
                })
                .map((row) => {
                    const section = RECORD_SECTIONS[row.refType];
                    const key = `${row.refType}:${row.refId}`;

                    return {
                        type: row.refType,
                        id: row.refId,
                        label: ENTITY_LABEL_KEYS.has(row.refType) ? entityLabels[row.refType] ?? row.refType : row.refType,
                        name: names.value[key],
                        to: section && !unreadable.value[key] ? recordLink(section, row.refId) : undefined,
                    };
                });
        });

        // Name each record with a page; one the actor may not read keeps its id, unlinked.
        await Promise.all(references.value
            .filter((reference) => RECORD_SECTIONS[reference.type] && reference.type !== EntityType.SESSION)
            .map(async (reference) => {
                const api = pickEntityAPI(httpClient, reference.type as ClientEntityAPIKey);

                if (!api?.getOne) {
                    return;
                }

                try {
                    const { data } = await api.getOne(reference.id);
                    const row = data as { name?: string, displayName?: string | null };
                    const name = row.displayName || row.name;

                    if (name) {
                        names.value = { ...names.value, [`${reference.type}:${reference.id}`]: name };
                    }
                } catch {
                    // missing permission or a deleted record: the id stands in
                    unreadable.value = { ...unreadable.value, [`${reference.type}:${reference.id}`]: true };
                }
            }));

        const label = computed(() => (entity.value ? translateEntityName(EntityType.EVENT, entity.value) : ''));

        // The record the event is about, else the raw event name.
        const subTitle = computed(() => {
            const [primary] = references.value;

            if (!primary || !entity.value?.refType) {
                return entity.value?.name ?? '';
            }

            return `${primary.label} · ${primary.name ?? primary.id}`;
        });

        const actorTo = computed(() => {
            const { value } = entity;

            if (!value?.actorId || !value.actorType) {
                return undefined;
            }

            const section = RECORD_SECTIONS[value.actorType];

            return section ? recordLink(section, value.actorId) : undefined;
        });

        const sessionTo = computed(() => recordLink(LayoutSection.SESSIONS, entity.value?.sessionId));
        const clientTo = computed(() => recordLink(LayoutSection.CLIENTS, entity.value?.clientId));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: label.value,
                url: `/events/${entity.value?.id}`,
            },
            path: route.path,
        }));

        const changes = computed(() => readChanges(entity.value?.data));

        const dataFormatted = computed(() => (entity.value?.data ? JSON.stringify(entity.value.data, null, 2) : null));

        return {
            actorTo,
            breadcrumbItems,
            clientTo,
            sessionTo,
            changes,
            dataFormatted,
            device: computed(() => describeUserAgent(entity.value?.requestUserAgent)),
            entity,
            factsClass: FACTS_CLASS,
            label,
            references,
            subTitle,
            translations,
        };
    },
});
</script>
<template>
    <div v-if="entity">
        <VCBreadcrumb
            :items="breadcrumbItems"
            class="mb-2"
        />
        <div class="mb-4">
            <h1 class="title no-border mb-0">
                <VCIcon
                    name="fa6-solid:clipboard-list"
                    class="me-1"
                /> {{ label }}
            </h1>
            <p class="sub-title">
                {{ subTitle }}
            </p>
        </div>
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
                    <RouterLink
                        v-if="reference.to"
                        :to="reference.to"
                        :class="{ 'font-mono text-xs': !reference.name }"
                    >
                        {{ reference.name ?? reference.id }}
                    </RouterLink>
                    <span
                        v-else
                        class="font-mono text-xs"
                    >{{ reference.id }}</span>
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
                        <RouterLink
                            v-if="actorTo"
                            :to="actorTo"
                        >
                            {{ entity.actorName ?? entity.actorId }}
                        </RouterLink>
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
                        <RouterLink
                            v-if="sessionTo"
                            :to="sessionTo"
                            class="font-mono"
                        >
                            {{ entity.sessionId }}
                        </RouterLink>
                        <span
                            v-else
                            class="font-mono"
                        >{{ entity.sessionId ?? '–' }}</span>
                    </dd>
                </div>
                <div>
                    <dt>{{ translations.application }}</dt>
                    <dd>
                        <RouterLink
                            v-if="clientTo"
                            :to="clientTo"
                            class="font-mono"
                        >
                            {{ entity.clientId }}
                        </RouterLink>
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
