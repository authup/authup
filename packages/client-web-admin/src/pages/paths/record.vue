<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { injectHTTPClient, useTranslations } from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { Path } from '@authup/core-kit';
import { extendObject } from '@authup/kit';
import { AdminSectionName } from '../../sections/name.ts';
import {
    buildEntityBreadcrumb,
    buildRecordHeading,
    replaceRecordKeyWithId,
    useAdminErrorToast,
    useAdminToast,
    useSectionBreadcrumb,
    useSectionURLs,
} from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { useRecordTabs, useRecordViewCrumb } from '../../record/index.ts';
import RecordTabBar from '../../record/RecordTabBar.vue';
import { VCBadge } from '@vuecs/elements';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageOutlet from '../../route/PageOutlet.ts';

export default defineComponent({
    components: {
        PageOutlet,
        RecordTabBar,
        VCBadge,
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
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.PATHS);
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.PATHS);
        const entityId = ref<string>();
        const tabs = useRecordTabs(AdminSectionName.PATHS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.PATHS, entityId);

        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GENERAL,
            },
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GLOBAL,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.PATH,
                count: 1,
            },
        ]);

        const translate = useTranslate();

        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<Path | null> = ref(null);

        try {
            entity = ref(await httpClient
                .path
                .getOne(route.params.id as string)
                .then((response) => response.data));
        } catch {
            await router.replace({ path: sectionUrls.overviewUrl });
        }

        await replaceRecordKeyWithId(router, route, entity.value?.id);
        entityId.value = entity.value?.id;

        const items = computed(() => (entity.value ? [
            {
                name: '',
                icon: 'fa6-solid:arrow-left',
                url: sectionUrls.overviewUrl,
            },
            {
                name: translationsDefault.general,
                icon: 'fa6-solid:bars',
                url: admin.buildRecordURL(AdminSectionName.PATHS, entity.value.id) ?? sectionUrls.overviewUrl,
            },
            // the overview is General here
            ...tabs.value.slice(1),
        ] : []));

        // The heading leads with the segment name (or the display name), so
        // the full path is what the line under it should say. It only falls
        // back to the derived path where the folder carries no description
        // of its own.
        const heading = computed(() => buildRecordHeading(entity.value ? {
            ...entity.value,
            description: entity.value.description || entity.value.path,
        } : {}));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: heading.value.label,
                url: admin.buildRecordURL(AdminSectionName.PATHS, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleUpdated = async (e: Path) => {
            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                        data: { entity: translationsDefault.path },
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
            translationsDefault,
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
            <h1 class="a-title title no-border mb-0">
                <VCIcon
                    name="fa6-solid:folder-tree"
                    class="me-1"
                /> {{ heading.label }}
                <VCBadge
                    v-if="entity.realmId === null"
                    color="neutral"
                    variant="soft"
                    class="ms-2 align-middle"
                >
                    {{ translationsDefault.global }}
                </VCBadge>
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
