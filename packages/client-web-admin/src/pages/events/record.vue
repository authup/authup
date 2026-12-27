<script lang="ts">
import type { EventReferenceNames } from '@authup/client-web-components';
import {
    buildEventReferenceKey,
    listEventReferences,
    loadEventReferenceNames,
} from '@authup/client-web-components';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { TranslatorTranslationEntityKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { defineComponent, reactive } from 'vue';
import { AdminSectionName } from '../../sections/name.ts';
import RecordShell from '../RecordShell.vue';
import type { ShellRecordHeadingFn, ShellRecordLoadFn } from '../types.ts';

/**
 * An event: what happened to which records, who did it and from where. The
 * referenced records are named and linked where the actor may read them.
 */
export default defineComponent({
    components: { RecordShell },
    setup() {
        // The entity nouns a reference may carry, by their key.
        const entityLabels = useTranslations(Object.values(TranslatorTranslationEntityKey).map((key) => ({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key,
            count: 1,
        }))) as Record<string, string>;

        const httpClient = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();

        // loaded with the event, so the heading names the record at once
        const pageProps = reactive<{ names: EventReferenceNames }>({ names: { names: {}, unreadable: {} } });
        let event : EventEntity | undefined;

        const load : ShellRecordLoadFn = async (id) => {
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

            event = { ...record.data, references: listed?.data[0]?.references ?? [] };
            pageProps.names = await loadEventReferenceNames(httpClient, event);

            return event;
        };

        // Under the event's name: the record it is about, else the raw event name.
        const heading : ShellRecordHeadingFn = (record) => {
            const [primary] = event?.refType ? listEventReferences(event) : [];

            return {
                label: translateEntityName(EntityType.EVENT, record),
                subTitle: primary ?
                    `${entityLabels[primary.type] ?? primary.type} · ${pageProps.names.names[buildEventReferenceKey(primary.type, primary.id)] ?? primary.id}` :
                    record.name ?? '',
            };
        };

        return {
            section: AdminSectionName.EVENTS,
            type: EntityType.EVENT,
            heading,
            load,
            pageProps,
        };
    },
});
</script>
<template>
    <RecordShell
        :section="section"
        :type="type"
        :load="load"
        :heading="heading"
        :page-props="pageProps"
        hide-lone-overview
    />
</template>
