/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineSchema } from '@rapiq/core';
import type { EventReference } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';

// Upstream: tada5hi/rapiq#1106 (a schema without declared relations admits every registry-named segment)
const schemaMapping = { event: EntityType.EVENT };

export const eventReferenceSchema = defineSchema<EventReference>({
    name: EntityType.EVENT_REFERENCE,
    indexes: [
        ['refId', 'refType'],
    ],
    fields: { default: ['id', 'eventId', 'refType', 'refId'] },
    filters: {
        allowed: ['refType', 'refId'],
        indexed: true,
        arrays: [],
    },
    relations: { allowed: ['event'] },
    sorts: { allowed: [] },
    schemaMapping,
});
