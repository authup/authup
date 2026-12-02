<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import type { SessionToken } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import {
    TranslatorTranslationAppKey,
    TranslatorTranslationCommonKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { useNow, useTranslations } from '@authup/client-web-kit';
import { defineQuery } from '@rapiq/core';
import { VCLink } from '@vuecs/link';
import type { TableColumn } from '@vuecs/table';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { injectRecordLinkResolver } from '../../../composables/record-link/index.ts';
import { describeUserAgent } from '../../../core/user-agent.ts';
import { APagination } from '../../utility/pagination/index.ts';
import { ASessionTokens } from './ASessionTokens.ts';

type TokenStatus = 'active' | 'consumed' | 'revoked' | 'expired';

const STATUS_CLASS : Record<TokenStatus, string> = {
    active: 'bg-success-600/15 text-success-600',
    consumed: 'bg-neutral-500/15 text-fg-muted',
    revoked: 'bg-error-600/15 text-error-600',
    expired: 'bg-neutral-500/15 text-fg-muted',
};

/** The tokens issued within one session, newest first. */
export default defineComponent({
    components: {
        APagination,
        ASessionTokens,
        VCLink,
        VCTimeago,
    },
    props: {
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
    },
    emits: ['failed'],
    setup(props, { emit }) {
        const query = computed(() => defineQuery<SessionToken>({
            filters: { sessionId: props.entity.id },
            sorts: { createdAt: 'DESC' },
        }));

        const translations = useTranslations([
            { namespace: TranslatorTranslationNamespace.COMMON, key: TranslatorTranslationCommonKey.APPLICATION },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.KIND },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.IP_ADDRESS },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.EXPIRES_AT },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.STATUS },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_DEVICE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_ACTIVE },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_CONSUMED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_REVOKED },
            { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.SESSION_TOKEN_STATUS_EXPIRED },
        ]);

        const recordLink = injectRecordLinkResolver();
        const now = useNow();

        const statusOf = (row: SessionToken) : TokenStatus => {
            if (row.revokedAt) {
                return 'revoked';
            }

            if (row.consumedAt) {
                return 'consumed';
            }

            if (row.expiresAt && Date.parse(row.expiresAt) < now.value) {
                return 'expired';
            }

            return 'active';
        };

        const statusLabels = computed<Record<TokenStatus, string>>(() => ({
            active: translations.sessionTokenStatusActive,
            consumed: translations.sessionTokenStatusConsumed,
            revoked: translations.sessionTokenStatusRevoked,
            expired: translations.sessionTokenStatusExpired,
        }));

        const columns = computed<TableColumn<SessionToken>[]>(() => [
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
                label: translations.sessionDevice,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'createdAt',
                label: translations.createdAt,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'expiresAt',
                label: translations.expiresAt,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'status',
                label: translations.status,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
        ]);

        return {
            clientTo: (row: SessionToken) => recordLink(EntityType.CLIENT, row.clientId),
            columns,
            describeUserAgent,
            handleFailed: (e: Error) => emit('failed', e),
            query,
            statusClass: (row: SessionToken) => STATUS_CLASS[statusOf(row)],
            statusLabel: (row: SessionToken) => statusLabels.value[statusOf(row)],
        };
    },
});
</script>
<template>
    <ASessionTokens
        :query="query"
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
                :columns="columns"
                :busy="props.busy"
            >
                <template #cell-kind="{ row }">
                    <span class="font-mono">{{ row.kind }}</span>
                </template>
                <template #cell-client="{ row }">
                    <VCLink
                        v-if="clientTo(row)"
                        :to="clientTo(row)!"
                    >
                        {{ row.client?.name ?? row.clientId }}
                    </VCLink>
                    <span v-else>{{ row.client?.name ?? row.clientId ?? '–' }}</span>
                </template>
                <template #cell-ipAddress="{ row }">
                    <span class="font-mono">{{ row.ipAddress ?? '–' }}</span>
                </template>
                <template #cell-userAgent="{ row }">
                    <span :title="row.userAgent">{{ describeUserAgent(row.userAgent) ?? row.userAgent ?? '–' }}</span>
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
                    <span
                        class="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
                        :class="statusClass(row)"
                        data-token-status
                    >{{ statusLabel(row) }}</span>
                </template>
            </VCTable>
        </template>
    </ASessionTokens>
</template>
