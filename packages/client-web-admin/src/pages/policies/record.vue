<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslations,
} from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { Policy } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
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
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { injectAdmin } from '../../admin/inject.ts';
import { useRecordTabs, useRecordViewCrumb } from '../../record/index.ts';
import RecordTabBar from '../../record/RecordTabBar.vue';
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
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.POLICIES);
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.POLICIES);
        const entityId = ref<string>();
        const tabs = useRecordTabs(AdminSectionName.POLICIES, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.POLICIES, entityId);

        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.COMMON,
                key: TranslatorTranslationCommonKey.GENERAL,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.POLICY,
                count: 1,
            },
        ]);

        const translate = useTranslate();
        const translateEntityName = useEntityNameTranslator();

        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<Policy | null> = ref(null);

        try {
            entity = ref(await httpClient
                .policy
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
                url: admin.buildRecordURL(AdminSectionName.POLICIES, entity.value.id) ?? sectionUrls.overviewUrl,
            },
            // the overview is General here
            ...tabs.value.slice(1),
        ] : []));

        const heading = computed(() => buildRecordHeading(
            entity.value ?? {},
            (record) => translateEntityName(EntityType.POLICY, record),
        ));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: heading.value.label,
                url: admin.buildRecordURL(AdminSectionName.POLICIES, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleUpdated = async (e: Policy) => {
            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                        data: { entity: translationsDefault.policy },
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
            items,
            entity,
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
                    name="fa6-solid:scale-balanced"
                    class="me-1"
                />
                {{ heading.label }}
            </h1>
            <p
                v-if="heading.subTitle"
                class="a-sub-title"
            >
                {{ heading.subTitle }}
            </p>
        </div>
        <RecordTabBar :items="items" />

        <div>
            <PageOutlet
                :entity="entity"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
    </div>
</template>
