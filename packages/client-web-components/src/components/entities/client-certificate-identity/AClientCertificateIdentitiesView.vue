<!--
  - Copyright (c) 2026.
  - Author Peter Placzek (tada5hi)
  - For the full copyright and license information,
  - view the LICENSE file that was distributed with this source code.
  -->
<script lang="ts">
import { usePermissionCheck, useTranslations } from '@authup/client-web-kit';
import { ClientAuthMethod, PermissionName, buildClientCertificateURI } from '@authup/core-kit';
import type { Client, ClientCertificateIdentity } from '@authup/core-kit';
import {
    TranslatorTranslationActionKey,
    TranslatorTranslationClientKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationFieldKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { defineQuery } from '@rapiq/core';
import { VCButton } from '@vuecs/button';
import { VCIcon } from '@vuecs/icon';
import {
    VCModal,
    VCModalClose,
    VCModalContent,
    VCModalTitle,
} from '@vuecs/overlays';
import type { TableColumn } from '@vuecs/table';
import type { PropType } from 'vue';
import { computed, defineComponent, ref } from 'vue';
import { AEntityDelete } from '../../utility/entity/AEntityDelete.ts';
import type { ListMeta } from '../../utility/entity/collection/types.ts';
import { APagination } from '../../utility/pagination/index.ts';
import { AClientCertificateIdentities } from './AClientCertificateIdentities.ts';
import AClientCertificateIdentityForm from './AClientCertificateIdentityForm.vue';
import { useClientCertificateIdentityTypeLabels } from './composable.ts';
import { CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS } from './constants.ts';

export default defineComponent({
    components: {
        AClientCertificateIdentities,
        AClientCertificateIdentityForm,
        AEntityDelete,
        APagination,
        VCButton,
        VCIcon,
        VCModal,
        VCModalClose,
        VCModalContent,
        VCModalTitle,
    },
    props: {
        entity: {
            type: Object as PropType<Client>,
            required: true,
        },
    },
    emits: ['updated', 'failed'],
    setup(props, { emit }) {
        const hasReadPermission = usePermissionCheck({ name: CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS });
        const hasUpdatePermission = usePermissionCheck({ name: PermissionName.CLIENT_UPDATE });

        const query = computed(() => defineQuery<ClientCertificateIdentity>({
            filters: { clientId: props.entity.id },
            relations: ['trustAnchor'],
        }));

        const showTlsHint = computed(() => props.entity.authMethod !== ClientAuthMethod.TLS);

        const clientURI = computed(() => buildClientCertificateURI(props.entity.id));

        const typeLabels = useClientCertificateIdentityTypeLabels();

        // The offset comes with the first answer, so a list that could not be
        // loaded is not taken for an empty one.
        const isEmpty = (list: { total: number, meta: ListMeta }) => list.total === 0 &&
            typeof list.meta.pagination?.offset === 'number';

        const adding = ref(false);

        const close = () => {
            adding.value = false;
        };

        const handleFailed = (e: Error) => {
            emit('failed', e);
        };

        const handleOpenChange = (open: boolean) => {
            if (!open) {
                close();
            }
        };

        const translations = useTranslations([
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_DESCRIPTION,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_TLS_HINT,
            },
            {
                namespace: TranslatorTranslationNamespace.CLIENT,
                key: TranslatorTranslationClientKey.CERTIFICATE_IDENTITY_EMPTY_HINT,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.TYPE,
            },
            {
                namespace: TranslatorTranslationNamespace.FIELD,
                key: TranslatorTranslationFieldKey.VALUE,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.ADD,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.ABORT,
            },
            {
                namespace: TranslatorTranslationNamespace.ACTION,
                key: TranslatorTranslationActionKey.CLOSE,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.CLIENT_CERTIFICATE_IDENTITY,
                count: 1,
            },
            {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.TRUST_ANCHOR,
                count: 1,
            },
        ]);

        const columns = computed<TableColumn<ClientCertificateIdentity>[]>(() => [
            {
                key: 'trustAnchor',
                label: translations.trustAnchor,
                headerClass: 'text-left',
                cellClass: 'text-left',
            },
            {
                key: 'type',
                label: translations.type,
                headerClass: 'text-left',
                cellClass: 'text-left whitespace-nowrap',
            },
            {
                key: 'value',
                label: translations.value,
                headerClass: 'text-left',
                cellClass: 'text-left break-all',
            },
            {
                key: 'options',
                label: '',
                cellClass: 'text-center',
            },
        ]);

        // Without the key permissions the read answers the identity with no
        // joined anchor, which still names it by id.
        const renderAnchor = (row: ClientCertificateIdentity) => row.trustAnchor?.name ?? row.trustAnchorId;

        return {
            adding,
            clientURI,
            close,
            columns,
            handleFailed,
            handleOpenChange,
            hasReadPermission,
            hasUpdatePermission,
            isEmpty,
            query,
            renderAnchor,
            showTlsHint,
            translations,
            typeLabels,
        };
    },
});
</script>
<template>
    <AClientCertificateIdentities
        v-if="hasReadPermission"
        :query="query"
        :client-id="entity.id"
        @failed="handleFailed"
    >
        <template #header="props">
            <div class="mb-3 flex items-start justify-between gap-3">
                <div>
                    <p class="mb-0">
                        {{ translations.certificateIdentityDescription }}
                    </p>
                    <p
                        v-if="showTlsHint"
                        class="mb-0 text-fg-muted"
                    >
                        {{ translations.certificateIdentityTlsHint }}
                    </p>
                </div>
                <VCButton
                    v-if="hasUpdatePermission"
                    size="sm"
                    color="primary"
                    @click="adding = true"
                >
                    <template #leading>
                        <VCIcon name="fa6-solid:plus" />
                    </template>
                    {{ translations.add }}
                </VCButton>
            </div>
            <div
                v-if="isEmpty(props)"
                class="mb-3"
            >
                <p class="mb-1">
                    {{ translations.certificateIdentityEmptyHint }}
                </p>
                <code class="block font-mono break-all rounded-md bg-bg-muted p-3">{{ clientURI }}</code>
            </div>
        </template>
        <template #body="props">
            <VCModal
                :open="adding"
                @update:open="handleOpenChange"
            >
                <VCModalContent>
                    <div class="flex items-center justify-between gap-2 mb-3">
                        <VCModalTitle>{{ translations.clientCertificateIdentity }}</VCModalTitle>
                        <VCModalClose
                            icon
                            :aria-label="translations.close"
                        >
                            <VCIcon name="fa6-solid:xmark" />
                        </VCModalClose>
                    </div>
                    <AClientCertificateIdentityForm
                        :client-id="entity.id"
                        :realm-id="entity.realmId"
                        @created="(identity) => { props.created(identity); close(); }"
                        @failed="handleFailed"
                    >
                        <template #actions>
                            <VCButton
                                type="button"
                                size="sm"
                                color="neutral"
                                class="mt-3"
                                :label="translations.abort"
                                @click="close"
                            />
                        </template>
                    </AClientCertificateIdentityForm>
                </VCModalContent>
            </VCModal>
            <VCTable
                :data="props.data"
                :columns="columns"
                :busy="props.busy"
            >
                <template #cell-trustAnchor="{ row }">
                    {{ renderAnchor(row) }}
                </template>
                <template #cell-type="{ row }">
                    {{ typeLabels[row.type] }}
                </template>
                <template #cell-options="{ row }">
                    <AEntityDelete
                        v-if="hasUpdatePermission"
                        :entity-id="row.id"
                        entity-type="clientCertificateIdentity"
                        :with-text="false"
                        @deleted="props.deleted"
                        @failed="handleFailed"
                    />
                </template>
            </VCTable>
        </template>
        <template #footer="props">
            <APagination
                :busy="props.busy"
                :meta="props.meta"
                clamp-page
                :load="props.load"
            />
        </template>
    </AClientCertificateIdentities>
</template>
