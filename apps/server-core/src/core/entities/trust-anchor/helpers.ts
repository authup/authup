/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType, EventScope } from '@authup/core-kit';
import type { EventName, TrustAnchor } from '@authup/core-kit';
import { EntityConflictError } from '@authup/errors';
import { buildEntityDiff } from '../event/index.ts';
import type { EventRecordInput } from '../event/index.ts';
import type { ITrustAnchorRepository, TrustAnchorAuditFields, TrustAnchorRemoveOptions } from './types.ts';

export function pickTrustAnchorAuditFields(entity: TrustAnchor): TrustAnchorAuditFields {
    return {
        name: entity.name,
        enabled: entity.enabled,
    };
}

/**
 * The audit event of a trust anchor write, without its actor. Trust anchors
 * have no entity subscriber, so whoever writes one records it: an enabled
 * anchor turns on mTLS client auth for a realm. It never carries certificate
 * bytes (#3269).
 */
export function buildTrustAnchorEvent(
    name: `${EventName}`,
    entity: TrustAnchor,
    previous?: TrustAnchorAuditFields,
): EventRecordInput {
    const fields = pickTrustAnchorAuditFields(entity);
    const diff = previous ? buildEntityDiff(fields, previous) : {};

    return {
        scope: EventScope.ENTITY,
        name,
        refType: EntityType.TRUST_ANCHOR,
        refId: entity.id,
        references: [],
        realmId: entity.realmId ?? null,
        data: {
            ...fields,
            ...(Object.keys(diff).length > 0 ? { diff } : {}),
        },
    };
}

export function assertTrustAnchorUnused(uses: number, label = 'The trust anchor'): void {
    if (uses > 0) {
        throw new EntityConflictError(`${label} is still in use (${uses} reference${uses === 1 ? '' : 's'}).`);
    }
}

/**
 * Removes the anchor unless an identity names it, and answers the removed
 * row, or null when there is none. The foreign key cascades, so that a realm
 * can be deleted; removing an anchor on its own must not take identities
 * along. Creating an identity takes the lock held here, so none can be added
 * between the count and the cascade.
 */
export async function removeUnusedTrustAnchor(
    repository: ITrustAnchorRepository,
    id: string,
    options: TrustAnchorRemoveOptions = {},
): Promise<TrustAnchor | null> {
    return repository.transaction(async (locked) => {
        const current = await locked.findOneBy({ id });

        if (!current) {
            return null;
        }

        options.assert?.(current);

        const uses = await locked.countUses(id);

        assertTrustAnchorUnused(uses, options.label);

        const output = { ...current };

        await locked.remove(current);

        return output;
    }, { lock: 'write-non-key' });
}
