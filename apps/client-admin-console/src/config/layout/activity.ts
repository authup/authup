/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';

/** Whether records of an entity type perform events: users and clients act, sessions carry what ran in them. */
export function isActingEntityType(entityType: string) : boolean {
    return entityType === EntityType.USER ||
        entityType === EntityType.CLIENT ||
        entityType === EntityType.SESSION;
}
