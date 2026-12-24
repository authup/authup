<script lang="ts">
import type { Event as EventEntity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import {
    buildEventReferenceKey,
    listEventReferences,
    loadEventReferenceNames,
} from '@authup/client-web-components';
import type { EventReferenceNames } from '@authup/client-web-components';
import { TranslatorTranslationEntityKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { AdminSectionName } from '../../sections/name.ts';
import {
    buildEntityBreadcrumb,
    useSectionBreadcrumb,
    useSectionURLs,
} from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { useRecordTabs, useRecordViewCrumb } from '../../record/index.ts';
import RecordTabBar from '../../record/RecordTabBar.vue';
import PageOutlet from '../../route/PageOutlet.ts';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

/**
 * An event: what happened to which records, who did it and from where. The
 * referenced records are named and linked where the actor may read them.
 */
export default defineComponent({
    components: {
        PageOutlet,
        RecordTabBar,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const route = useRoute();
        const router = useRouter();

        // These resolve through inject(), so they have to run before the
        // record fetch below is awaited.
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.EVENTS);
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.EVENTS);
        const entityId = ref<string>();
        const items = useRecordTabs(AdminSectionName.EVENTS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.EVENTS, entityId);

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
        // loaded before the first render, so the heading names the record at once
        let names : EventReferenceNames = { names: {}, unreadable: {} };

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

            const event = { ...record.data, references: listed?.data[0]?.references ?? [] };

            entity = ref(event);
            names = await loadEventReferenceNames(httpClient, event);
        } catch {
            // only while the visitor is still on this event
            if (route.params.id === id) {
                await router.replace({ path: sectionUrls.overviewUrl });
            }
        }

        entityId.value = entity.value?.id;

        const label = computed(() => (entity.value ? translateEntityName(EntityType.EVENT, entity.value) : ''));

        // The record the event is about, else the raw event name.
        const subTitle = computed(() => {
            const [primary] = entity.value?.refType ? listEventReferences(entity.value) : [];

            if (!primary) {
                return entity.value?.name ?? '';
            }

            const noun = entityLabels[primary.type] ?? primary.type;

            return `${noun} · ${names.names[buildEventReferenceKey(primary.type, primary.id)] ?? primary.id}`;
        });

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: label.value,
                url: admin.buildRecordURL(AdminSectionName.EVENTS, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        return {
            breadcrumbItems,
            entity,
            items,
            label,
            names,
            subTitle,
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
            <h1 class="a-title title no-border mb-0">
                <VCIcon
                    name="fa6-solid:clipboard-list"
                    class="me-1"
                /> {{ label }}
            </h1>
            <p class="a-sub-title">
                {{ subTitle }}
            </p>
        </div>
        <RecordTabBar
            v-if="items.length > 1"
            :items="items"
        />
        <PageOutlet
            :entity="entity"
            :names="names"
        />
    </div>
</template>
