<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { defineQuery } from '@rapiq/core';
import type { IdentityProviderAccount } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { usePermissionCheck, useTranslations } from '@authup/client-web-kit';
import type { TableColumn } from '@vuecs/table';
import { VCTimeago } from '@vuecs/timeago';
import type { PropType } from 'vue';
import { computed, defineComponent } from 'vue';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import { APagination } from '../../utility/pagination/index.ts';
import { AIdentityProviderAccounts } from './AIdentityProviderAccounts.ts';

/** The identity provider accounts linked to a user, newest first. */
export default defineComponent({
    components: {
        AEntityDelete,
        AIdentityProviderAccounts,
        APagination,
        VCTimeago,
    },
    props: {
        /** The user whose linked accounts are listed. */
        entity: {
            type: Object as PropType<{ id: string }>,
            required: true,
        },
    },
    emits: ['failed'],
    setup(props, { emit }) {
        const query = computed(() => defineQuery<IdentityProviderAccount>({
            filters: { userId: props.entity.id },
            relations: ['provider'],
            sorts: { createdAt: 'DESC' },
        }));

        const hasDropPermission = usePermissionCheck({ name: PermissionName.IDENTITY_PROVIDER_ACCOUNT_DELETE });

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER,
                count: 1,
            },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.NAME },
            { namespace: TranslatorTranslationNamespace.FIELD, key: TranslatorTranslationFieldKey.CREATED_AT },
        ]);

        const columns = computed<TableColumn<IdentityProviderAccount>[]>(() => [
            {
                key: 'provider',
                label: translations.identityProvider,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'providerUserName',
                label: translations.name,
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
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ]);

        return {
            query,
            columns,
            handleFailed: (e: Error) => emit('failed', e),
            hasDropPermission,
        };
    },
});
</script>
<template>
    <AIdentityProviderAccounts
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
                <template #cell-provider="{ row }">
                    {{ row.provider?.displayName || row.provider?.name || row.providerId }}
                </template>
                <template #cell-createdAt="{ row }">
                    <VCTimeago :datetime="row.createdAt" />
                </template>
                <template #cell-options="{ row }">
                    <AEntityDelete
                        :entity-id="row.id"
                        entity-type="identityProviderAccount"
                        :with-text="false"
                        :disabled="!hasDropPermission"
                        @deleted="props.deleted"
                        @failed="handleFailed"
                    />
                </template>
            </VCTable>
        </template>
    </AIdentityProviderAccounts>
</template>
