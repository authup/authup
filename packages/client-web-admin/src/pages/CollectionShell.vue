<script lang="ts">
import type { EntityType, PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { usePermissionCheck, useTranslation } from '@authup/client-web-kit';
import { AContentAction } from '@authup/client-web-components';
import { useTranslate } from '@ilingo/vue';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { PropType } from 'vue';
import { defineComponent } from 'vue';
import { injectAdmin } from '../admin/inject.ts';
import {
    useAdminErrorToast,
    useAdminToast,
    useSectionBreadcrumb,
    useSectionURLs,
} from '../composables/index.ts';
import type { RecordNamed } from '../composables/index.ts';
import { useAdminLabel } from '../composables/label.ts';
import PageOutlet from '../route/PageOutlet.ts';

/**
 * The frame of a section with an add page: breadcrumb, title row and the
 * outlet its list and add pages fill. Icon and title are the mounted section's.
 */
export default defineComponent({
    components: {
        PageOutlet,
        AContentAction,
        VCBreadcrumb,
        VCIcon,
    },
    props: {
        /** The section name. */
        section: {
            type: String,
            required: true,
        },
        /** The entity type, whose noun the delete toast names. */
        type: {
            type: String as PropType<EntityType>,
            required: true,
        },
        /** The `authupApp` key of the line under the title. */
        description: {
            type: String as PropType<TranslatorTranslationAppKey>,
            required: true,
        },
        /** Without it the add action is disabled. */
        createPermission: {
            type: String as PropType<PermissionName>,
            required: true,
        },
    },
    setup(props) {
        const { icon, label } = injectAdmin().findSection(props.section)!;

        const toast = useAdminToast();
        const errorToast = useAdminErrorToast();
        const translate = useTranslate();

        const entityLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: props.type,
            count: 1,
        });

        const handleDeleted = async (entity: RecordNamed) => {
            toast.show({
                variant: 'success',
                body: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.ENTITY_DELETED,
                    data: { entity: entityLabel.value, name: entity.name },
                }),
            });
        };

        return {
            breadcrumbItems: useSectionBreadcrumb(props.section, { add: true }),
            descriptionText: useTranslation({
                namespace: TranslatorTranslationNamespace.APP,
                key: props.description,
            }),
            handleDeleted,
            handleFailed: (e: Error) => errorToast.show(e),
            hasAddPermission: usePermissionCheck({ name: props.createPermission }),
            icon,
            sectionUrls: useSectionURLs(props.section),
            title: useAdminLabel(label),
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
                <h1 class="a-title title no-border mb-0">
                    <VCIcon
                        :name="icon"
                        class="me-1"
                    /> {{ title }}
                </h1>
                <p class="a-sub-title">
                    {{ descriptionText }}
                </p>
            </div>
            <AContentAction
                :overview-url="sectionUrls.overviewUrl"
                :add-url="sectionUrls.addUrl"
                :add-disabled="!hasAddPermission"
            />
        </div>
        <PageOutlet
            @deleted="handleDeleted"
            @failed="handleFailed"
        />
    </div>
</template>
