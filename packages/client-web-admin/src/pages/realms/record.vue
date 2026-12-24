<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { injectHTTPClient, useTranslations } from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { RealmEndpoints } from '@authup/core-http-kit';
import type { Realm } from '@authup/core-kit';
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
    useSectionBreadcrumb,
    useSectionURLs,
} from '../../composables/index.ts';
import { injectAdmin } from '../../admin/inject.ts';
import { useRecordTabs, useRecordViewCrumb } from '../../record/index.ts';
import RecordTabBar from '../../record/RecordTabBar.vue';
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
        const handleFailed = (e: unknown) => errorToast.show(e);
        const route = useRoute();
        const router = useRouter();

        // These resolve through inject(), so they have to run before the
        // record fetch below is awaited.
        const admin = injectAdmin();
        const sectionUrls = useSectionURLs(AdminSectionName.REALMS);
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.REALMS);
        const entityId = ref<string>();
        const tabs = useRecordTabs(AdminSectionName.REALMS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.REALMS, entityId);

        const translationsDefault = useTranslations(
            [
                {
                    namespace: TranslatorTranslationNamespace.COMMON,
                    key: TranslatorTranslationCommonKey.GENERAL,
                },
                {
                    namespace: TranslatorTranslationNamespace.ENTITY,
                    key: TranslatorTranslationEntityKey.REALM,
                    count: 1,
                },
            ],
        );

        const translate = useTranslate();

        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<Realm | null> = ref(null);
        let endpoints : Ref<RealmEndpoints | null> = ref(null);

        try {
            const response = await httpClient
                .realm
                .getOne(route.params.id as string);

            entity = ref(response.data);
            endpoints = ref(response.meta.endpoints);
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
                url: admin.buildRecordURL(AdminSectionName.REALMS, entity.value.id) ?? sectionUrls.overviewUrl,
            },
            // the overview is General here
            ...tabs.value.slice(1),
        ] : []));

        const heading = computed(() => buildRecordHeading(entity.value ?? {}));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: heading.value.label,
                url: admin.buildRecordURL(AdminSectionName.REALMS, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleUpdated = async (e: Realm) => {
            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                        data: { entity: translationsDefault.realm },
                    }),
                });
            }

            if (!entity.value) {
                return;
            }

            const previousName = entity.value.name;

            extendObject(entity.value, e);

            // A rename moves the issuer, and the update response carries
            // no meta, so the endpoints are re-read from the record.
            if (typeof e.name !== 'undefined' && e.name !== previousName) {
                try {
                    const response = await httpClient
                        .realm
                        .getOne(entity.value.id);

                    endpoints.value = response.meta.endpoints;
                } catch (error) {
                    handleFailed(error);
                }
            }
        };

        return {
            heading,
            breadcrumbItems,
            entity,
            endpoints,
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
            <h1 class="a-title title no-border mb-0">
                <VCIcon
                    name="fa6-solid:building"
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
        <RecordTabBar :items="items" />
        <div>
            <PageOutlet
                :entity="entity"
                :endpoints="endpoints"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
    </div>
</template>
