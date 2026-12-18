/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { FormOption } from '@vuecs/forms';
import type { TableColumn } from '@vuecs/table';
import type { ComputedRef, MaybeRefOrGetter } from 'vue';

export type ClientOwnerContext = {
    realmId: MaybeRefOrGetter<string | null | undefined>,
};

export type ClientOwnerResult = {
    /** The owner filter's options: no client, then the readable clients. */
    options: ComputedRef<FormOption[]>,
    /** The owner column, or nothing while the actor may not read clients. */
    columns: ComputedRef<TableColumn<{ clientId: Client['id'] | null }>[]>,
};
