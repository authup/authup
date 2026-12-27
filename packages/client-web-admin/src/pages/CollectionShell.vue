<script lang="ts">
import type { PermissionName } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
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
 * The frame of a section: breadcrumb, title row and the outlet its list and
 * add pages fill. Icon and title are the mounted section's.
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
        /**
         * Without it the add action is disabled. A section without an add
         * page names none and gets neither the action nor a deletion toast.
         */
        createPermission: {
            type: String as PropType<PermissionName>,
            default: undefined,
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

        const handleFailed = (e: Error) => errorToast.show(e);

        const handleDeleted = async (entity: RecordNamed & { path?: unknown }) => {
            toast.show({
                variant: 'success',
                body: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.ENTITY_DELETED,
                    data: {
                        entity: entityLabel.value,
                        // folders of one name are told apart by their full path
                        name: props.type === EntityType.PATH ? entity.path : entity.name,
                    },
                }),
            });
        };

        return {
            breadcrumbItems: useSectionBreadcrumb(props.section, { add: !!props.createPermission }),
            descriptionText: useTranslation({
                namespace: TranslatorTranslationNamespace.APP,
                key: props.description,
            }),
            hasAddPermission: props.createPermission ?
                usePermissionCheck({ name: props.createPermission }) :
                false,
            icon,
            listeners: props.createPermission ?
                { deleted: handleDeleted, failed: handleFailed } :
                { failed: handleFailed },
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
                v-if="createPermission"
                :overview-url="sectionUrls.overviewUrl"
                :add-url="sectionUrls.addUrl"
                :add-disabled="!hasAddPermission"
            />
        </div>
        <PageOutlet v-on="listeners" />
    </div>
</template>
