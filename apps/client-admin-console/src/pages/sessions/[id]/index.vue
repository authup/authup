<script lang="ts">

import type { Event as EventEntity, Session, SessionToken } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import { defineQuery } from '@rapiq/core';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    injectStore,
    useEntityNameTranslator,
    usePermissionCheck,
    useTranslation,
    useTranslations,
    useTranslationsForNamespace,
} from '@authup/client-web-kit';
import {
    AEntityDelete,
    AEvents,
    APagination,
    ASessionTokens,
} from '@authup/client-web-components';
import { storeToRefs } from 'pinia';
import type { TableColumn } from '@vuecs/table';
import { VCIcon } from '@vuecs/icon';
import { VCBreadcrumb } from '@vuecs/navigation';
import type { Ref } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { LayoutSection } from '../../../config/layout/index.ts';
import { useRoute, useRouter } from 'vue-router';
import { buildEntityBreadcrumb, useSectionBreadcrumb } from '../../../composables/breadcrumb.ts';
import { useErrorToast } from '../../../composables/error.ts';

export default defineComponent({
    components: {
        AEntityDelete,
        AEvents,
        APagination,
        ASessionTokens,
        VCBreadcrumb,
        VCIcon,
    },
    async setup() {
        const route = useRoute();
        const router = useRouter();
        const httpClient = injectHTTPClient();
        const translateEntityName = useEntityNameTranslator();
        const eventLabel = (row: EventEntity) => translateEntityName(EntityType.EVENT, row);

        // Resolves through inject(), so it has to run before the record fetch
        // below is awaited.
        const breadcrumbBase = useSectionBreadcrumb(LayoutSection.SESSIONS);

        const store = injectStore();
        const { sessionId } = storeToRefs(store);

        const hasDropPermission = usePermissionCheck({ name: PermissionName.SESSION_DELETE });
        const hasEventReadPermission = usePermissionCheck({ name: PermissionName.EVENT_READ });

        const errorToast = useErrorToast();
        const handleFailed = (e: Error) => errorToast.show(e);

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.GENERAL },
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.APPLICATION },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SUBJECT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.KIND },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.AUTH_METHOD },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.MFA_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.USER_AGENT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.REFRESHED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SEEN_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.EXPIRES_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.STATUS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ID },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.ACTOR },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.BACK },
        ]);

        const subTitle = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.SESSION,
            count: 1,
        });

        const translationsApp = useTranslationsForNamespace(
            TranslatorTranslationNamespace.APP,
            [
                { key: TranslatorTranslationAppKey.SESSION_CURRENT },
                { key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_ACTIVE },
                { key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_CONSUMED },
                { key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_REVOKED },
                { key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_EXPIRED },
            ],
        );

        const translationTokens = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.SESSION_TOKEN,
            count: 2,
        });

        const translationEvents = useTranslation({
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.EVENT,
            count: 2,
        });

        // A record that cannot be loaded sends the visitor back to the
        // collection; the template renders nothing until then (`v-if`).
        let resolved : Ref<{ session: Session, subjectName: string | null } | null> = ref(null);

        try {
            const response = await httpClient.session.getOne(route.params.id as string);

            let subjectName: string | null = null;

            try {
                if (response.data.userId) {
                    const userResponse = await httpClient.user.getOne(response.data.userId);

                    subjectName = userResponse.data.name;
                } else if (response.data.clientId) {
                    const clientResponse = await httpClient.client.getOne(response.data.clientId);

                    subjectName = clientResponse.data.name;
                }
            } catch {
                // stripped by permissions or deleted subject: fall back to the sub uuid
            }

            resolved = ref({ session: response.data, subjectName });
        } catch {
            await router.replace({ path: '/sessions' });
        }

        const entity = computed(() => resolved.value?.session ?? null);
        const subjectName = computed(() => resolved.value?.subjectName ?? null);

        const tokensQuery = defineQuery<SessionToken>({
            filters: { sessionId: route.params.id as string },
            sorts: { createdAt: 'DESC' },
        });

        const eventsQuery = defineQuery<EventEntity>({
            filters: { sessionId: route.params.id as string },
            sorts: { createdAt: 'DESC' },
        });

        const tokenStatus = (row: SessionToken) : string => {
            if (row.revokedAt) {
                return translationsApp.sessionTokenStatusRevoked;
            }

            if (row.consumedAt) {
                return translationsApp.sessionTokenStatusConsumed;
            }

            if (row.expiresAt && Date.parse(row.expiresAt) < Date.now()) {
                return translationsApp.sessionTokenStatusExpired;
            }

            return translationsApp.sessionTokenStatusActive;
        };

        const tokenColumns = computed<TableColumn<SessionToken>[]>(() => [
            {
                key: 'kind',
                label: translations.kind,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'client',
                label: translations.application,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'ipAddress',
                label: translations.ipAddress,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'userAgent',
                label: translations.userAgent,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'createdAt',
                label: translations.createdAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'expiresAt',
                label: translations.expiresAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
            {
                key: 'status',
                label: translations.status,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
        ]);

        const eventColumns = computed<TableColumn<EventEntity>[]>(() => [
            {
                key: 'name',
                label: translations.name,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'actor',
                label: translations.actor,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'requestIpAddress',
                label: translations.ipAddress,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'createdAt',
                label: translations.createdAt,
                headerClass: 'text-center',
                cellClass: 'text-center',
            },
        ]);

        const items = computed(() => [
            {
                name: translations.back,
                icon: 'fa6-solid:arrow-left',
                url: '/sessions',
            },
        ]);

        const breadcrumbItems = computed(() => buildEntityBreadcrumb({
            base: breadcrumbBase.value,
            entity: {
                label: subjectName.value ?? entity.value?.sub ?? '',
                url: `/sessions/${entity.value?.id}`,
            },
            path: route.path,
            tabs: items.value,
        }));

        const handleDeleted = async () => {
            await router.replace({ path: '/sessions' });
        };

        return {
            eventLabel,
            subTitle,
            breadcrumbItems,
            entity,
            subjectName,
            sessionId,
            hasDropPermission,
            hasEventReadPermission,
            items,
            tokensQuery,
            tokenColumns,
            tokenStatus,
            eventsQuery,
            eventColumns,
            translations,
            translationsApp,
            translationTokens,
            translationEvents,
            handleDeleted,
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
                    name="fa6-solid:desktop"
                    class="me-1"
                /> {{ subjectName ?? entity.sub }}
            </h1>
            <p class="sub-title">
                {{ subTitle }}
            </p>
        </div>
        <div class="mb-2 flex items-center justify-between">
            <VCNavItems
                :data="items"
                variant="pills"
            />
            <span
                v-if="entity.id === sessionId"
                class="inline-flex items-center rounded-full bg-primary-600/10 px-2 py-0.5 text-xs font-medium text-primary-600"
            >
                {{ translationsApp.sessionCurrent }}
            </span>
            <AEntityDelete
                v-else
                :entity-id="entity.id"
                entity-type="session"
                :with-text="true"
                :disabled="!hasDropPermission"
                @deleted="handleDeleted"
                @failed="handleFailed"
            />
        </div>
        <div class="flex flex-wrap -mx-2">
            <div class="w-full md:w-1/3 px-2 mb-3">
                <h6 class="title">
                    {{ translations.general }}
                </h6>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.subject }}</span>
                    <span class="text-right break-all">{{ subjectName ?? entity.sub }}</span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.kind }}</span>
                    <span class="text-right break-all">{{ entity.subKind }}</span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.authMethod }}</span>
                    <span
                        v-if="entity.authMethod"
                        class="text-right break-all font-mono"
                    >{{ entity.authMethod }}</span>
                    <span
                        v-else
                        class="text-right"
                    >&ndash;</span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.mfaAt }}</span>
                    <span
                        v-if="entity.mfaAt"
                        class="text-right"
                    ><VCTimeago :datetime="entity.mfaAt" /></span>
                    <span
                        v-else
                        class="text-right"
                    >&ndash;</span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.ipAddress }}</span>
                    <span class="text-right break-all font-mono">{{ entity.ipAddress }}</span>
                </div>
                <div class="flex justify-between gap-2 py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.userAgent }}</span>
                    <span class="text-right break-all">{{ entity.userAgent }}</span>
                </div>
            </div>
            <div class="w-full md:w-1/3 px-2 mb-3">
                <h6 class="title">
                    {{ subTitle }}
                </h6>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.id }}</span>
                    <span class="text-right break-all font-mono">{{ entity.id }}</span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.createdAt }}</span>
                    <span class="text-right"><VCTimeago :datetime="entity.createdAt" /></span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.refreshedAt }}</span>
                    <span
                        v-if="entity.refreshedAt"
                        class="text-right"
                    ><VCTimeago :datetime="entity.refreshedAt" /></span>
                    <span
                        v-else
                        class="text-right"
                    >&ndash;</span>
                </div>
                <div class="flex justify-between gap-2 border-b border-border py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.seenAt }}</span>
                    <span
                        v-if="entity.seenAt"
                        class="text-right"
                    ><VCTimeago :datetime="entity.seenAt" /></span>
                    <span
                        v-else
                        class="text-right"
                    >&ndash;</span>
                </div>
                <div class="flex justify-between gap-2 py-1 text-sm">
                    <span class="text-fg-muted">{{ translations.expiresAt }}</span>
                    <span class="text-right"><VCTimeago :datetime="entity.expiresAt" /></span>
                </div>
            </div>
        </div>
        <h6 class="title">
            {{ translationTokens }}
        </h6>
        <ASessionTokens
            :query="tokensQuery"
            :body="{ tag: 'div' }"
            :footer="true"
            @failed="handleFailed"
        >
            <template #footer="props">
                <APagination
                    :busy="props.busy"
                    :meta="props.meta"
                    :load="props.load"
                />
            </template>
            <template #body="props">
                <VCTable
                    :data="props.data"
                    :columns="tokenColumns"
                    :busy="props.busy"
                >
                    <template #cell-kind="{ row }">
                        <span class="font-mono">{{ row.kind }}</span>
                    </template>
                    <template #cell-client="{ row }">
                        {{ row.client?.name ?? row.clientId ?? '–' }}
                    </template>
                    <template #cell-userAgent="{ row }">
                        <span :title="row.userAgent">{{ row.userAgent }}</span>
                    </template>
                    <template #cell-createdAt="{ row }">
                        <VCTimeago :datetime="row.createdAt" />
                    </template>
                    <template #cell-expiresAt="{ row }">
                        <VCTimeago
                            v-if="row.expiresAt"
                            :datetime="row.expiresAt"
                        />
                        <span v-else>&ndash;</span>
                    </template>
                    <template #cell-status="{ row }">
                        {{ tokenStatus(row) }}
                    </template>
                </VCTable>
            </template>
        </ASessionTokens>
        <template v-if="hasEventReadPermission">
            <h6 class="title mt-3">
                {{ translationEvents }}
            </h6>
            <AEvents
                :query="eventsQuery"
                :body="{ tag: 'div' }"
                :footer="true"
                @failed="handleFailed"
            >
                <template #footer="props">
                    <APagination
                        :busy="props.busy"
                        :meta="props.meta"
                        :load="props.load"
                    />
                </template>
                <template #body="props">
                    <VCTable
                        :data="props.data"
                        :columns="eventColumns"
                        :busy="props.busy"
                    >
                        <template #cell-name="{ row }">
                            <div class="leading-tight">
                                {{ eventLabel(row) }}
                                <div class="text-xs text-fg-muted">
                                    {{ row.scope }}.{{ row.name }}
                                </div>
                            </div>
                        </template>
                        <template #cell-actor="{ row }">
                            <div
                                v-if="row.actorName || row.actorId"
                                class="leading-tight"
                            >
                                {{ row.actorName ?? row.actorId }}
                                <div
                                    v-if="row.actorType"
                                    class="text-xs text-fg-muted"
                                >
                                    {{ row.actorType }}
                                </div>
                            </div>
                            <span v-else>&ndash;</span>
                        </template>
                        <template #cell-requestIpAddress="{ row }">
                            <span v-if="row.requestIpAddress">{{ row.requestIpAddress }}</span>
                            <span v-else>&ndash;</span>
                        </template>
                        <template #cell-createdAt="{ row }">
                            <VCTimeago :datetime="row.createdAt" />
                        </template>
                    </VCTable>
                </template>
            </AEvents>
        </template>
    </div>
</template>
