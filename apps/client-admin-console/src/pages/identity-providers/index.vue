<script lang="ts">
import type { IdentityProvider } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    usePermissionCheck,
    useTranslations,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import { useTranslate } from '@ilingo/vue';
import { AContentAction } from '@authup/client-web-components';
import {
    AdminSectionName,
    adminSections,
    buildAdminSectionURLs,
    findAdminSection,
} from '@authup/client-web-admin';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import { defineComponent } from 'vue';
import { useSectionBreadcrumb } from '../../composables/breadcrumb.ts';
import { useErrorToast } from '../../composables/error.ts';
import { useToast } from '../../composables/toast.ts';

export default defineComponent({
    components: {
        AContentAction,
        VCBreadcrumb,
        VCIcon,
    },
    setup() {
        const breadcrumbItems = useSectionBreadcrumb(AdminSectionName.IDENTITY_PROVIDERS, { add: true });
        const sectionUrls = buildAdminSectionURLs('', findAdminSection(adminSections, AdminSectionName.IDENTITY_PROVIDERS)!);

        const toast = useToast();
        const errorToast = useErrorToast();
        const handleFailed = (e: Error) => errorToast.show(e);

        const hasAddPermission = usePermissionCheck({ name: PermissionName.IDENTITY_PROVIDER_CREATE });

        const translationsDefault = useTranslations(
            [
                {
                    namespace: TranslatorTranslationNamespace.ENTITY,
                    key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER,
                    count: 2,
                },
            ],
        );

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.IDENTITY_PROVIDER_DESCRIPTION },
            ],
        );

        const translate = useTranslate();

        const handleDeleted = async (e: IdentityProvider) => {
            if (toast) {
                toast.show({
                    variant: 'success',
                    body: await translate({
                        namespace: TranslatorTranslationNamespace.APP,
                        key: TranslatorTranslationAppKey.ENTITY_DELETED,
                        data: {
                            entity: await translate({
                                namespace: TranslatorTranslationNamespace.ENTITY,
                                key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER,
                                count: 1,
                            }),
                            name: e.name,
                        },
                    }),
                });
            }
        };

        return {
            sectionUrls,
            breadcrumbItems,
            handleDeleted,
            handleFailed,
            hasAddPermission,
            translationsDefault,
            translationsApp,
        };
    },
});
</script>
<template>
    <div>
        <VCBreadcrumb
            :items="breadcrumbItems"
            class="mb-2"
        />
        <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
                <h1 class="title no-border mb-0">
                    <VCIcon
                        name="fa6-solid:atom"
                        class="me-1"
                    /> {{ translationsDefault.identityProvider }}
                </h1>
                <p class="sub-title">
                    {{ translationsApp.identityProviderDescription }}
                </p>
            </div>
            <AContentAction
                :overview-url="sectionUrls.overviewUrl"
                :add-url="sectionUrls.addUrl"
                :add-disabled="!hasAddPermission"
            />
        </div>
        <RouterView
            @deleted="handleDeleted"
            @failed="handleFailed"
        />
    </div>
</template>
