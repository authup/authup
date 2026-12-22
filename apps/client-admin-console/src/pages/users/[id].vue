<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { injectHTTPClient, useTranslation } from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import type { User } from '@authup/core-kit';
import { extendObject } from '@authup/kit';
import { AdminSectionName } from '@authup/client-web-admin';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRecordTabs, useRecordViewCrumb } from '../../composables/record-views.ts';
import { buildRecordHeading, replaceRecordKeyWithId } from '../../composables/record.ts';
import { useRoute, useRouter } from 'vue-router';
import { buildEntityBreadcrumb, buildPathAncestors, useSectionBreadcrumb } from '../../composables/breadcrumb.ts';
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
        const breadcrumbBase = useSectionBreadcrumb(AdminSectionName.USERS);

        const translate = useTranslate();

        const userLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.USER,
            count: 1,
        });

        // Resolves permissions through inject(): before the record fetch is awaited.
        const entityId = ref<string>();
        const items = useRecordTabs(AdminSectionName.USERS, entityId);
        const viewCrumb = useRecordViewCrumb(AdminSectionName.USERS, entityId);

        const httpClient = injectHTTPClient();

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<User | null> = ref(null);

        try {
            entity = ref(await httpClient
                .user
                .getOne(route.params.id as string, { fields: ['+email', '+attributes'], relations: ['path'] })
                .then((response) => response.data));
        } catch {
            await router.replace({ path: '/users' });
        }

        await replaceRecordKeyWithId(router, route, entity.value?.id);

        entityId.value = entity.value?.id;

        const heading = computed(() => buildRecordHeading(entity.value ?? {}));

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            ancestors: buildPathAncestors(entity.value?.path),
            entity: {
                label: heading.value.label,
                url: `/users/${entity.value?.id}`,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleUpdated = async (e: User) => {
            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                        data: { entity: userLabel.value },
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
                    name="fa6-solid:user"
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
