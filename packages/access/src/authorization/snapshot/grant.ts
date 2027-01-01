/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { defineIssueItem } from '@ebec/core';
import { ValidupError } from 'validup';
import { isGrant } from '../../permission/grant/index.ts';
import type { Grant } from '../../permission/grant/index.ts';
import type { AnyPolicy } from '../../policy/index.ts';
import { normalizeRealmScope } from '../../realm-scope/index.ts';
import { projectAuthorizationPolicy } from '../policy.ts';
import { toBinding, toPermission, toPolicy } from '../resolved.ts';
import type { AuthorizationEvaluatorOptions } from '../types.ts';
import { toSerializablePolicy } from './serialize.ts';

/**
 * A grant as a snapshot stores it: a copy in plain JSON data, each policy tree
 * reduced to what its type's validator reads, so without an `id`, a name or
 * any other member no evaluator looks at. Two projected grants can therefore
 * be compared by their configuration alone. Unlike `buildAuthorizationSnapshot`,
 * which withholds what it cannot store, it throws a `ValidupError` for
 * anything that is no grant or carries a tree that does not project in full.
 */
export async function buildAuthorizationSnapshotGrant(
    grant: Grant,
    options: Pick<AuthorizationEvaluatorOptions, 'validators'> = {},
) : Promise<Grant> {
    if (!isGrant(grant)) {
        throw new ValidupError([defineIssueItem({ message: 'The value is not a grant.', path: [] })]);
    }

    const policies : AnyPolicy[] = [];

    for (const [index, raw] of (grant.policies ?? []).entries()) {
        const policy = toSerializablePolicy(toPolicy(await projectAuthorizationPolicy(raw, options.validators)));

        if (!policy) {
            throw new ValidupError([defineIssueItem({
                message: 'The policy holds a value JSON cannot carry.',
                path: ['policies', index],
            })]);
        }

        policies.push(policy);
    }

    return toBinding(toPermission(grant.permission), policies, normalizeRealmScope(grant.realmScope));
}
