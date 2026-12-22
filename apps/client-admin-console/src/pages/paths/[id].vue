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
import { AdminSectionName } from '@authup/client-web-admin';
import { VCBadge } from '@vuecs/elements';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { buildRecordHeading, replaceRecordKeyWithId } from '../../composables/record.ts';
import { useRoute, useRouter } from 'vue-router';
import { buildEntityBreadcrumb, useSectionBreadcrumb } from '../../composables/breadcrumb.ts';
import { useErrorToast } from '../../composables/error.ts';
import { useToast } from '../../composables/toast.ts';

export default defineComponent({
    components: {
        VCBadge,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const toast = useToast();
        const errorToast = useErrorToast();
        const handleFailed = (e: Error) => errorToast.show(e);
        const route = useRoute();
        const router = useRouter();

        // Resolves through inject(), so it has to run before the record fetch
        // below is awaited.
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.PATHS);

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
            await router.replace({ path: '/paths' });
        }

        await replaceRecordKeyWithId(router, route, entity.value?.id);

        const items = computed(() => (entity.value ? [
            {
                name: '',
                icon: 'fa6-solid:arrow-left',
                url: '/paths',
            },
            {
                name: translationsDefault.general,
                icon: 'fa6-solid:bars',
                url: `/paths/${entity.value.id}`,
            },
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
                url: `/paths/${entity.value?.id}`,
            },
            path: route.path,
            tabs: items.value,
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
            <h1 class="title no-border mb-0">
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
                class="sub-title"
            >
                {{ heading.subTitle }}
            </p>
        </div>
        <div class="mb-2">
            <VCNavItems
                :data="items"
                variant="pills"
            />
        </div>
        <div>
            <RouterView
                :entity="entity"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
    </div>
</template>
