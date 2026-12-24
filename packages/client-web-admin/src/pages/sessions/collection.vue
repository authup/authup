<script lang="ts">
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useTranslations, useTranslationsForNamespace } from '@authup/client-web-kit';
import { AdminSectionName } from '../../sections/name.ts';
import {
    useAdminErrorToast,
    useSectionBreadcrumb,
} from '../../composables/index.ts';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import { defineComponent } from 'vue';
import PageOutlet from '../../route/PageOutlet.ts';

export default defineComponent({
    components: {
        PageOutlet,
        VCBreadcrumb,
        VCIcon,
    },
    setup() {
        const breadcrumbItems = useSectionBreadcrumb(AdminSectionName.SESSIONS);

        const errorToast = useAdminErrorToast();
        const handleFailed = (e: Error) => errorToast.show(e);

        const translationsDefault = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SESSION,
                count: 2,
            },
        ]);

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.SESSION_DESCRIPTION },
            ],
        );

        return {
            breadcrumbItems,
            handleFailed,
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
        <div class="mb-3">
            <h1 class="a-title title no-border mb-0">
                <VCIcon
                    name="fa6-solid:desktop"
                    class="me-1"
                /> {{ translationsDefault.session }}
            </h1>
            <p class="a-sub-title">
                {{ translationsApp.sessionDescription }}
            </p>
        </div>
        <PageOutlet
            @failed="handleFailed"
        />
    </div>
</template>
