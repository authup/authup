<script lang="ts">
import { injectHTTPClient, useTranslations } from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { TrustAnchor } from '@authup/core-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationEntityKey, TranslatorTranslationNamespace } from '@authup/i18n';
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
import PageOutlet from '../../route/PageOutlet.ts';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export default defineComponent({
    components: {
        RecordTabBar,
        PageOutlet,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const route = useRoute();
        const router = useRouter();

        // These resolve through inject(), so they have to run before the
        // record fetch below is awaited.
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.TRUST_ANCHORS);
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.TRUST_ANCHORS);
        const entityId = ref<string>();
        const tabs = useRecordTabs(AdminSectionName.TRUST_ANCHORS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.TRUST_ANCHORS, entityId);

        // Same rule, and the reason this page used to answer 500 on a server
        // render: these sat below the await, where `inject()` no longer
        // resolves, so `useAdminToast()` threw "No ToastManager available". Every
        // sibling detail page already resolves them here.
        const toast = useAdminToast();
        const errorToast = useAdminErrorToast();

        const translate = useTranslate();
        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.TRUST_ANCHOR,
                count: 1,
            },
        ]);


        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<TrustAnchor | null> = ref(null);

        try {
            entity = ref(await httpClient
                .trustAnchor
                .getOne(route.params.id as string)
                .then((response) => response.data));
        } catch {
            await router.replace({ path: sectionUrls.overviewUrl });
        }

        await replaceRecordKeyWithId(router, route, entity.value?.id);
        entityId.value = entity.value?.id;

        const handleUpdated = async (updated: TrustAnchor) => {
            if (entity.value) {
                extendObject(entity.value, updated);
            }

            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                        data: { entity: translations.trustAnchor },
                    }),
                });
            }
        };

        const items = computed(() => [
            {
                name: '',
                icon: 'fa6-solid:arrow-left',
                url: sectionUrls.overviewUrl,
            },
            // the overview alone needs no tab
            ...(tabs.value.length > 1 ? tabs.value : []),
        ]);

        const heading = computed(() => buildRecordHeading(entity.value ?? {}));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: heading.value.label,
                url: admin.buildRecordURL(AdminSectionName.TRUST_ANCHORS, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        return {
            heading,
            breadcrumbItems,
            entity,
            handleFailed: (e: Error) => errorToast.show(e),
            handleUpdated,
            items,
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
                    name="fa6-solid:certificate"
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
        />
        <PageOutlet
            :entity="entity"
            @updated="handleUpdated"
            @failed="handleFailed"
        />
    </div>
</template>
