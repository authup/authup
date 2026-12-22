<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    useEntityNameTranslator,
    useTranslation,
} from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { Permission } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { extendObject } from '@authup/kit';
import { AdminSectionName } from '@authup/client-web-admin';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRecordTabs, useRecordViewCrumb } from '../../composables/record-views.ts';
import { buildRecordHeading, replaceRecordKeyWithId } from '../../composables/record.ts';
import { useRoute, useRouter } from 'vue-router';
import { buildEntityBreadcrumb, useSectionBreadcrumb } from '../../composables/breadcrumb.ts';
import { useErrorToast } from '../../composables/error.ts';
import { useToast } from '../../composables/toast.ts';

export default defineComponent({
    components: { VCBreadcrumb, VCIcon },
    async setup() {
        const toast = useToast();
        const errorToast = useErrorToast();
        const handleFailed = (e: Error) => errorToast.show(e);
        const route = useRoute();
        const router = useRouter();

        // Resolves through inject(), so it has to run before the record fetch
        // below is awaited.
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.PERMISSIONS);

        const entityLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.PERMISSION,
            count: 1,
        });


        // Resolves permissions through inject(): before the record fetch is awaited.
        const entityId = ref<string>();
        const items = useRecordTabs(AdminSectionName.PERMISSIONS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.PERMISSIONS, entityId);

        const translate = useTranslate();
        const translateEntityName = useEntityNameTranslator();

        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<Permission | null> = ref(null);

        try {
            entity = ref(await httpClient
                .permission
                .getOne(route.params.id as string)
                .then((response) => response.data));
        } catch {
            await router.replace({ path: '/permissions' });
        }

        await replaceRecordKeyWithId(router, route, entity.value?.id);

        entityId.value = entity.value?.id;

        const heading = computed(() => buildRecordHeading(
            entity.value ?? {},
            (record) => translateEntityName(EntityType.PERMISSION, record),
        ));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: heading.value.label,
                url: `/permissions/${entity.value?.id}`,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleUpdated = async (e: Permission) => {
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
            <h1 class="title no-border mb-0">
                <VCIcon
                    name="fa6-solid:key"
                    class="me-1"
                />
                {{ heading.label }}
            </h1>
            <p
                v-if="heading.subTitle"
                class="sub-title"
            >
                {{ heading.subTitle }}
            </p>
        </div>
        <div
            class="mb-2"
            data-record-tabs
        >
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
