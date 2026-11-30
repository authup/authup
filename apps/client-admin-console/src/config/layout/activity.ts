/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { ActivityDirection } from './types.ts';

/**
 * The base filter of a record's activity. "changes" lists the events
 * referencing the record (both keys match one reference row); "actions"
 * lists the events the record performed.
 */
export function buildActivityFilters(
    direction: ActivityDirection,
    entityType: string,
    id: string,
) : ObjectLiteral {
    if (direction === 'actions') {
        return { actorType: entityType, actorId: id };
    }

    return { 'references.refType': entityType, 'references.refId': id };
}
