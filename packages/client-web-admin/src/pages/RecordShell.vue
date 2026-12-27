<script lang="ts">
import type { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useEntityNameTranslator, useTranslation } from '@authup/client-web-kit';
import { extendObject } from '@authup/kit';
import { useTranslate } from '@ilingo/vue';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { PropType, Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { injectAdmin } from '../admin/inject.ts';
import {
    buildEntityBreadcrumb,
    buildRecordHeading,
    replaceRecordKeyWithId,
    useAdminErrorToast,
    useAdminToast,
    useIsCurrentRecord,
    usePathAncestors,
    useSectionBreadcrumb,
    useSectionURLs,
} from '../composables/index.ts';
import { useRecordTabs, useRecordViewCrumb } from '../record/index.ts';
import RecordTabBar from '../record/RecordTabBar.vue';
import PageOutlet from '../route/PageOutlet.ts';
import type { ShellRecord, ShellRecordHeadingFn, ShellRecordLoadFn } from './types.ts';

/**
 * The frame of a record: breadcrumb, heading, tabs and the outlet its
 * overview and record views fill. A record that cannot be loaded sends the
 * visitor back to the collection.
 */
export default defineComponent({
    components: {
        PageOutlet,
        RecordTabBar,
        VCBreadcrumb,
        VCIcon,
    },
    props: {
        /** The section name. */
        section: {
            type: String,
            required: true,
        },
        /** The entity type: its noun in the update toast, its catalog for the name of a built-in record. */
        type: {
            type: String as PropType<EntityType>,
            required: true,
        },
        /** Reads the record by the id or name in the URL. */
        load: {
            type: Function as PropType<ShellRecordLoadFn>,
            required: true,
        },
        /** For a section without record views: a back arrow leads the tabs and the overview is named General. */
        back: {
            type: Boolean,
            default: false,
        },
        /** No tab for the overview while it is the only one. */
        hideLoneOverview: {
            type: Boolean,
            default: false,
        },
        /** Names the record; by default its display name or name over its description. */
        heading: {
            type: Function as PropType<ShellRecordHeadingFn>,
            default: undefined,
        },
        /** Props of the pages inside the frame, next to the record itself. Reactive when `load` fills them. */
        pageProps: {
            type: Object as PropType<Record<string, unknown>>,
            default: undefined,
        },
    },
    emits: { updated: (_updated: Partial<ShellRecord>) => true },
    async setup(props, { emit }) {
        const route = useRoute();
        const router = useRouter();

        // Everything up to the read resolves through inject(), so it has to
        // run before the first await.
        const admin = injectAdmin();
        const { icon } = admin.findSection(props.section)!;
        const sectionUrls = useSectionURLs(props.section);
        const breadcrumbBase = useSectionBreadcrumb(props.section);
        const buildPathAncestors = usePathAncestors();
        const isCurrentRecord = useIsCurrentRecord();
        const toast = useAdminToast();
        const errorToast = useAdminErrorToast();
        const translate = useTranslate();
        const translateEntityName = useEntityNameTranslator();

        const entityLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: props.type,
            count: 1,
        });
        const generalLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.COMMON,
            key: TranslatorTranslationCommonKey.GENERAL,
        });

        const entityId = ref<string>();
        const tabs = useRecordTabs(props.section, entityId);
        const viewCrumb = useRecordViewCrumb(props.section, entityId);

        const entity : Ref<ShellRecord | null> = ref(null);

        try {
            entity.value = await props.load(route.params.id as string);
        } catch {
            if (isCurrentRecord()) {
                await router.replace({ path: sectionUrls.overviewUrl });
            }
        }

        if (isCurrentRecord()) {
            await replaceRecordKeyWithId(router, route, entity.value?.id);
        }

        entityId.value = entity.value?.id;

        const items = computed(() => {
            const [overview, ...rest] = tabs.value;
            const isLone = props.hideLoneOverview && rest.length === 0;

            if (!props.back) {
                return isLone ? [] : tabs.value;
            }

            return [
                {
                    name: '',
                    icon: 'fa6-solid:arrow-left',
                    url: sectionUrls.overviewUrl,
                },
                ...(overview && !isLone ? [{
                    ...overview,
                    name: generalLabel.value,
                    icon: 'fa6-solid:bars',
                }] : []),
                ...rest,
            ];
        });

        const recordHeading = computed(() => {
            if (entity.value && props.heading) {
                return props.heading(entity.value);
            }

            return buildRecordHeading(
                entity.value ?? {},
                (record) => translateEntityName(props.type, record),
            );
        });

        const breadcrumbItems = computed(() => {
            // a folder's own path is no folder it is filed under
            const path = typeof entity.value?.path === 'object' ? entity.value.path : null;

            return buildEntityBreadcrumb({
                base: breadcrumbBase.value,
                // a custom policy type may store an option of its own named `path`
                ancestors: buildPathAncestors(typeof path?.path === 'string' ? path : null),
                entity: {
                    label: recordHeading.value.label,
                    url: admin.buildRecordURL(props.section, entity.value?.id ?? '') ?? sectionUrls.overviewUrl,
                },
                path: route.path,
                tabs: items.value,
                view: viewCrumb.value,
            });
        });

        const handleUpdated = async (updated: Partial<ShellRecord>) => {
            toast.show({
                variant: 'success',
                body: await translate({
                    namespace: TranslatorTranslationNamespace.APP,
                    key: TranslatorTranslationAppKey.ENTITY_UPDATED,
                    data: { entity: entityLabel.value },
                }),
            });

            if (entity.value) {
                extendObject(entity.value, updated);
            }

            emit('updated', updated);
        };

        return {
            breadcrumbItems,
            entity,
            handleFailed: (e: Error) => errorToast.show(e),
            handleUpdated,
            icon,
            items,
            recordHeading,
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
        <div :class="items.length > 0 ? 'mb-3' : 'mb-4'">
            <h1 class="a-title title no-border mb-0">
                <VCIcon
                    :name="icon"
                    class="me-1"
                /> {{ recordHeading.label }}
                <slot
                    name="title"
                    :entity="entity"
                />
            </h1>
            <p
                v-if="recordHeading.subTitle"
                class="a-sub-title"
            >
                {{ recordHeading.subTitle }}
            </p>
        </div>
        <RecordTabBar
            v-if="items.length > 0"
            :items="items"
            data-record-tabs
        />
        <div>
            <PageOutlet
                v-bind="pageProps"
                :entity="entity"
                @updated="handleUpdated"
                @failed="handleFailed"
            />
        </div>
    </div>
</template>
