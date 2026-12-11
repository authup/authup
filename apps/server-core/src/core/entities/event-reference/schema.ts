/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { EventReference } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { UUID_FIELD_TYPE } from '../../query/field-types.ts';

export const eventReferenceSchema = defineSchema<EventReference>({
    name: EntityType.EVENT_REFERENCE,
    indexes: [
        ['refId', 'refType'],
    ],
    types: {
        eventId: UUID_FIELD_TYPE,
        id: UUID_FIELD_TYPE,
        refId: 'string',
        refType: 'string',
    },
    fields: { default: ['id', 'eventId', 'refType', 'refId'] },
    filters: {
        allowed: ['refType', 'refId'],
        indexed: true,
        arrays: [],
    },
    sorts: { allowed: [] },
    schemaMapping: { event: EntityType.EVENT },
});
