/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidationError } from '@authup/errors';
import type { Policy } from '@authup/core-kit';

/**
 * A policy without an owner is reachable by every client; an owned
 * policy only by its owner.
 */
export function assertPolicyReachableByOwner(
    policy: Pick<Policy, 'clientId'> | null | undefined,
    owner: string | null,
): void {
    if (!policy || policy.clientId === null) {
        return;
    }

    if (owner !== null && policy.clientId.toLowerCase() === owner.toLowerCase()) {
        return;
    }

    throw new ValidationError('The policy is owned by another client.');
}

/**
 * A policy tree has one owner: parent and child must share it.
 */
export function assertPolicyTreeOwner(
    parent: Pick<Policy, 'clientId'>,
    child: Pick<Policy, 'clientId'>,
): void {
    if ((parent.clientId?.toLowerCase() ?? null) === (child.clientId?.toLowerCase() ?? null)) {
        return;
    }

    throw new ValidationError(
        'A policy tree has one owner: the parent and the child must belong to the same client.',
    );
}
