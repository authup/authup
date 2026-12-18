/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import { usePermissionCheck, useTranslations } from '@authup/client-web-kit';
import { TranslatorTranslationAppKey, TranslatorTranslationNamespace } from '@authup/i18n';
import { computed } from 'vue';
import { FILTER_OWNER_NONE } from '../filter-condition/index.ts';
import { useClientFilterOptions } from '../filter-options/index.ts';
import type { ClientOwnerContext, ClientOwnerResult } from './types.ts';

/**
 * The filter options and the table column naming the client that owns a
 * role, permission or policy, both from one client read. A client the
 * options lack is shown by its id.
 */
export function useClientOwner(context: ClientOwnerContext) : ClientOwnerResult {
    const canReadClients = usePermissionCheck({ name: PermissionName.CLIENT_READ });
    const clients = useClientFilterOptions({ realmId: context.realmId, enabled: canReadClients });

    const translations = useTranslations([
        { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER },
        { namespace: TranslatorTranslationNamespace.APP, key: TranslatorTranslationAppKey.FILTER_OWNER_NONE },
    ]);

    const labels = computed(() => new Map(clients.value.map((client) => [client.value, client.label])));

    const options : ClientOwnerResult['options'] = computed(() => [
        { value: FILTER_OWNER_NONE, label: translations.filterOwnerNone },
        ...clients.value,
    ]);

    const columns : ClientOwnerResult['columns'] = computed(() => {
        if (!canReadClients.value) {
            return [];
        }

        return [{
            key: 'owner',
            label: translations.filterOwner,
            headerClass: 'text-left',
            cellClass: 'text-left',
            accessor: (row) => (row.clientId ? labels.value.get(row.clientId) ?? row.clientId : undefined),
        }];
    });

    return { options, columns };
}
