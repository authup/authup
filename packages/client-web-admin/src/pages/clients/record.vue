<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { injectHTTPClient, useTranslation } from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { Client } from '@authup/core-kit';
import { extendObject } from '@authup/kit';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    buildEntityBreadcrumb,
    buildRecordHeading,
    replaceRecordKeyWithId,
    useAdminErrorToast,
    useAdminToast,
    usePathAncestors,
    useSectionBreadcrumb,
    useSectionURLs,
} from '../../composables/index.ts';
import { injectAdminContext } from '../../context/index.ts';
import RecordTabBar from '../../record/RecordTabBar.vue';
import { useRecordTabs, useRecordViewCrumb } from '../../record/index.ts';
import { AdminSectionName } from '../../sections/name.ts';
import PageOutlet from '../../route/PageOutlet.ts';

export default defineComponent({
    components: {
        PageOutlet,
        RecordTabBar,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const toast = useAdminToast();
        const errorToast = useAdminErrorToast();
        const handleFailed = (e: Error) => errorToast.show(e);
        const route = useRoute();
        const router = useRouter();

        // These resolve through inject(), so they have to run before the
        // record fetch below is awaited.
        const context = injectAdminContext();
        const sectionUrls = useSectionURLs(AdminSectionName.CLIENTS);
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.CLIENTS);
        const buildPathAncestors = usePathAncestors();

        const entityLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.CLIENT,
            count: 1,
        });

        // Resolves permissions through inject(): before the record fetch is awaited.
        const entityId = ref<string>();
        const items = useRecordTabs(AdminSectionName.CLIENTS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.CLIENTS, entityId);

        const translate = useTranslate();

        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<Client | null> = ref(null);

        try {
            entity = ref(await httpClient
                .client
                .getOne(route.params.id as string, { fields: ['+secret'], relations: ['path'] })
                .then((response) => response.data));
        } catch {
            await router.replace({ path: sectionUrls.overviewUrl });
        }

        await replaceRecordKeyWithId(router, route, entity.value?.id);

        entityId.value = entity.value?.id;

        const heading = computed(() => buildRecordHeading(entity.value ?? {}));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            ancestors: buildPathAncestors(entity.value?.path),
            entity: {
                label: heading.value.label,
                url: context.buildRecordURL(AdminSectionName.CLIENTS, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleUpdated = async (e: Client) => {
            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                        data: { entity: entityLabel.value },
                    }),
                });
            }

            if (entity.value) {
                extendObject(entity.value, e);
            }
        };

        return {
            heading,
            breadcrumbItems,
            entity,
            items,
            handleUpdated,
            handleFailed,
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
        <div class="mb-3">
            <h1 class="title no-border mb-0">
                <VCIcon
                    name="fa6-solid:cube"
                    class="me-1"
                /> {{ heading.label }}
            </h1>
            <p
                v-if="heading.subTitle"
                class="a-sub-title"
            >
                {{ heading.subTitle }}
            </p>
        </div>
        <RecordTabBar
            :items="items"
            data-record-tabs
        />
        <div>
            <PageOutlet
                :entity="entity"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
    </div>
</template>
