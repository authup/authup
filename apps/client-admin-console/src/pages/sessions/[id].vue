<script lang="ts">
import type { Session } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    injectStore,
    useNow,
    usePermissionCheck,
    useTranslation,
    useTranslations,
} from '@authup/client-web-kit';
import { AEntityDelete } from '@authup/client-web-components';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import { storeToRefs } from 'pinia';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { buildEntityBreadcrumb, useSectionBreadcrumb } from '../../composables/breadcrumb.ts';
import { useErrorToast } from '../../composables/error.ts';
import { useRecordTabs, useRecordViewCrumb } from '../../composables/record-views.ts';
import { describeUserAgent } from '../../composables/user-agent.ts';
import { LayoutSection } from '../../config/layout/index.ts';

/**
 * The record shell of a session: its subject as the heading, whether it is
 * still valid, the revoke action and the record tabs.
 */
export default defineComponent({
    components: {
        AEntityDelete,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const route = useRoute();
        const router = useRouter();
        const httpClient = injectHTTPClient();
        const errorToast = useErrorToast();

        // Resolve through inject(), so they have to run before the record
        // fetch below is awaited.
        const breadcrumbBase = useSectionBreadcrumb(LayoutSection.SESSIONS);
        const entityId = ref<string>();
        const items = useRecordTabs(LayoutSection.SESSIONS, entityId);
        const viewCrumb = useRecordViewCrumb(LayoutSection.SESSIONS, entityId);

        const store = injectStore();
        const { sessionId } = storeToRefs(store);

        const hasDropPermission = usePermissionCheck({ name: PermissionName.SESSION_DELETE });
        const now = useNow();

        const sessionLabel = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.SESSION,
            count: 1,
        });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_CURRENT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_ACTIVE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_EXPIRED },
        ]);

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let entity : Ref<Session | null> = ref(null);

        const id = route.params.id as string;

        try {
            const { data } = await httpClient.session.getOne(id);

            // The subject and the application are read on their own, so a
            // missing read permission (or a deleted row) costs only the name.
            const [user, client] = await Promise.all([
                data.userId ?
                    httpClient.user.getOne(data.userId).then((response) => response.data).catch(() => null) :
                    null,
                data.clientId ?
                    httpClient.client.getOne(data.clientId).then((response) => response.data).catch(() => null) :
                    null,
            ]);

            entity = ref({
                ...data,
                user,
                client,
            });
        } catch {
            // only while the visitor is still on this session
            if (route.params.id === id) {
                await router.replace({ path: '/sessions' });
            }
        }

        entityId.value = entity.value?.id;

        const subjectName = computed(() => {
            const { value } = entity;

            if (!value) {
                return '';
            }

            const subject = value.subKind === 'client' ? value.client : value.user;

            return subject?.displayName || subject?.name || value.sub;
        });

        const device = computed(() => describeUserAgent(entity.value?.userAgent) ?? entity.value?.userAgent);

        const active = computed(() => !!entity.value && Date.parse(entity.value.expiresAt) > now.value);
        const current = computed(() => !!entity.value && entity.value.id === sessionId.value);

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: subjectName.value,
                url: `/sessions/${entity.value?.id}`,
            },
            path: route.path,
            tabs: items.value,
            view: viewCrumb.value,
        }));

        const handleDeleted = async () => {
            await router.replace({ path: '/sessions' });
        };

        return {
            active,
            breadcrumbItems,
            current,
            device,
            entity,
            handleDeleted,
            handleFailed: (e: Error) => errorToast.show(e),
            hasDropPermission,
            items,
            sessionLabel,
            subjectName,
            translations,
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
        <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
                <h1 class="title no-border mb-0 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                        <VCIcon
                            name="fa6-solid:desktop"
                            class="me-1"
                        />
                        {{ subjectName }}
                    </span>
                    <span
                        class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        :class="active ? 'bg-success-600/15 text-success-600' : 'bg-neutral-500/15 text-fg-muted'"
                        data-session-status
                    >
                        {{ active ? translations.sessionTokenStatusActive : translations.sessionTokenStatusExpired }}
                    </span>
                    <span
                        v-if="current"
                        class="inline-flex rounded-full bg-primary-600/10 px-2.5 py-0.5 text-xs font-semibold text-primary-600"
                        data-session-current
                    >
                        {{ translations.sessionCurrent }}
                    </span>
                </h1>
                <p class="sub-title">
                    {{ device ?? sessionLabel }}
                </p>
            </div>
            <AEntityDelete
                v-if="!current"
                :entity-id="entity.id"
                entity-type="session"
                :with-text="true"
                :disabled="!hasDropPermission"
                @deleted="handleDeleted"
                @failed="handleFailed"
            />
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
        <RouterView
            :entity="entity"
            @failed="handleFailed"
        />
    </div>
</template>
