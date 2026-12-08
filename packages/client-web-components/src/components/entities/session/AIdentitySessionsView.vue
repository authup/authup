<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { defineQuery } from '@rapiq/core';
import type { Session } from '@authup/core-kit';
import { EntityType, PermissionName } from '@authup/core-kit';
import { normalizeError } from '@authup/errors';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationAppKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    injectHTTPClient,
    usePermissionCheck,
    useTranslations,
} from '@authup/client-web-kit';
import type { TableColumn } from '@vuecs/table';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import { VCLink } from '@vuecs/link';
import { useAlertDialog } from '@vuecs/overlays';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { injectRecordLinkResolver } from '../../../composables/record-link/index.ts';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { APagination } from '../../utility/pagination/index.ts';
import { ASessions } from './ASessions.ts';

/**
 * The sessions of a user or a client, newest activity first, each linked to
 * its record page where the host has one. Logging the record out everywhere
 * emits `revoked` with the count; a refusal emits `failed`.
 */
export default defineComponent({
    components: {
        AEntityDelete,
        APagination,
        ASessions,
        VCButton,
        VCIcon,
        VCTimeago,
    },
    props: {
        /** The user or client whose sessions are listed. */
        entityId: {
            type: String,
            required: true,
        },
        // A client's sessions are the ones started for it, across every user.
        entityType: {
            type: String as PropType<'user' | 'client'>,
            default: 'user',
        },
    },
    emits: {
        revoked: (_count: number) => true,
        failed: (_error: Error) => true,
    },
    setup(props, { emit }) {
        const query = computed(() => defineQuery<Session>({
            filters: { [props.entityType === 'client' ? 'clientId' : 'userId']: props.entityId },
            sorts: { seenAt: 'DESC' },
        }));

        const hasDropPermission = usePermissionCheck({ name: PermissionName.SESSION_DELETE });

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.USER_AGENT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.SEEN_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.EXPIRES_AT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_REVOKE_ALL },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_REVOKE_ALL_CONFIRM_TITLE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_REVOKE_ALL_CONFIRM_DESCRIPTION },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.LOGOUT },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.DETAILS },
            { namespace: TranslatorTranslationNamespace.ACTION, key: TranslatorTranslationActionKey.ABORT },
        ]);

        const columns = computed<TableColumn<Session>[]>(() => [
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
                key: 'seenAt',
                label: translations.seenAt,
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
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ]);

        const httpClient = injectHTTPClient();
        const recordLink = injectRecordLinkResolver();
        const confirmDialog = useAlertDialog();
        const revoking = ref(false);

        // Admin "Log out everywhere": DELETE /sessions?filter[userId]=<id> revokes
        // every session of the target user on all devices (SESSION_DELETE + realm reach).
        const revokeAll = async (reload: () => Promise<void>) => {
            if (revoking.value) {
                return;
            }

            // the identity the operator confirms for, not whichever one the view shows by then
            const target = props.entityId;

            const confirmed = await confirmDialog({
                title: translations.sessionRevokeAllConfirmTitle,
                description: translations.sessionRevokeAllConfirmDescription,
                confirmLabel: translations.logout,
                cancelLabel: translations.abort,
                tone: 'error',
            });

            if (!confirmed || props.entityId !== target) {
                return;
            }

            revoking.value = true;

            try {
                const response = await httpClient.session.deleteMany({ filters: { userId: target } });

                emit('revoked', response.count);

                await reload();
            } catch (e) {
                emit('failed', normalizeError(e));
            } finally {
                revoking.value = false;
            }
        };

        return {
            query,
            columns,
            hasDropPermission,
            translations,
            revoking,
            revokeAll,
            detailsTo: (id: string) => recordLink(EntityType.SESSION, id),
            handleFailed: (e: Error) => emit('failed', e),
            VCLink,
        };
    },
});
</script>
<template>
    <ASessions
        :query="query"
        :body="{ tag: 'div' }"
        :footer="true"
        @failed="handleFailed"
    >
        <template #header="props">
            <div
                v-if="hasDropPermission && entityType === 'user'"
                class="flex justify-end mb-2"
            >
                <VCButton
                    data-sessions-revoke-all
                    :label="translations.sessionRevokeAll"
                    size="sm"
                    color="error"
                    variant="outline"
                    :disabled="revoking || (props.total ?? 0) === 0"
                    @click="revokeAll(props.load)"
                >
                    <template #leading>
                        <VCIcon name="fa6-solid:right-from-bracket" />
                    </template>
                </VCButton>
            </div>
        </template>
        <template #footer="props">
            <APagination
                :busy="props.busy"
                :meta="props.meta"
                clamp-page
                :load="props.load"
            />
        </template>
        <template #body="props">
            <VCTable
                :data="props.data"
                :columns="columns"
                :busy="props.busy"
            >
                <template #cell-userAgent="{ row }">
                    <span :title="row.userAgent">{{ row.userAgent }}</span>
                </template>
                <template #cell-seenAt="{ row }">
                    <VCTimeago
                        v-if="row.seenAt"
                        :datetime="row.seenAt"
                    />
                    <span v-else>&ndash;</span>
                </template>
                <template #cell-expiresAt="{ row }">
                    <VCTimeago :datetime="row.expiresAt" />
                </template>
                <template #cell-options="{ row }">
                    <VCButton
                        v-if="detailsTo(row.id)"
                        :as="VCLink"
                        :to="detailsTo(row.id)"
                        :aria-label="translations.details"
                        :title="translations.details"
                        size="sm"
                        color="primary"
                        variant="outline"
                        class="me-1"
                    >
                        <template #leading>
                            <VCIcon name="fa6-solid:bars" />
                        </template>
                    </VCButton>
                    <AEntityDelete
                        :entity-id="row.id"
                        entity-type="session"
                        :with-text="false"
                        :disabled="!hasDropPermission"
                        @deleted="props.deleted"
                        @failed="handleFailed"
                    />
                </template>
            </VCTable>
        </template>
    </ASessions>
</template>
