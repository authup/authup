/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { DecisionStrategy, pickRecord } from '@authup/kit';
import { isValidupError } from 'validup';
import {
    aggregateGrants,
    buildPermissionKey,
    grantDominates,
    isGrantEqual,
} from '../permission/grant/index.ts';
import type { Grant } from '../permission/grant/index.ts';
import { BuiltInPolicyType } from '../policy/index.ts';
import type { AnyPolicy } from '../policy/index.ts';
import { buildAuthorizationSnapshotGrant } from './snapshot/grant.ts';

/**
 * A holder may pass on a grant to a token acting as them only where the token
 * provably never passes a check the holder would fail:
 *
 * - The token's grant names the same permission, reaches no further and carries
 *   every restriction of ONE of the holder's grants. It may add more.
 * - The restrictions of a grant are its own policies and those of the
 *   permission's definition, except the two every holder of the grant passes:
 *   the check that a grant is held and an identity check naming no type.
 * - A restriction that reads who asks (an identity type, a client, a realm)
 *   decides the same for both, since the token acts as its holder.
 *
 * Restrictions are compared by configuration alone, after `buildAuthorizationSnapshotGrant` left
 * out ids and names: both are the caller's claim.
 */

/** The restrictions that must ALL pass for the grant's policies to pass. */
function readRestrictions(grant: Grant) : AnyPolicy[] {
    const split = (policy: AnyPolicy) : AnyPolicy[] => {
        const isConjunction = policy.type === BuiltInPolicyType.COMPOSITE &&
            !policy.invert &&
            (policy.decisionStrategy ?? DecisionStrategy.UNANIMOUS) === DecisionStrategy.UNANIMOUS &&
            policy.children.length > 0;

        return isConjunction ? policy.children.flatMap((child: AnyPolicy) => split(child)) : [policy];
    };

    // folds the policies under the permission's decision strategy
    const policy = aggregateGrants([grant])[0]?.grants[0]?.policy;

    return policy ? split(policy) : [];
}

/** Passes for everybody, inverted too: the evaluator reads no `invert` without types. */
function isIdentityOfAnyType(policy: AnyPolicy) : boolean {
    return policy.type === BuiltInPolicyType.IDENTITY && !policy.types?.length;
}

function isPassedByEveryHolder(policy: AnyPolicy) : boolean {
    return isIdentityOfAnyType(policy) ||
        (policy.type === BuiltInPolicyType.PERMISSION_BINDING && !policy.invert);
}

/** Whether the policy decides the same for a token as for its holder. */
function isTransferable(policy: AnyPolicy) : boolean {
    switch (policy.type) {
        case BuiltInPolicyType.ATTRIBUTES:
        case BuiltInPolicyType.ATTRIBUTE_NAMES:
        case BuiltInPolicyType.DATE:
        case BuiltInPolicyType.TIME:
        case BuiltInPolicyType.REALM_MATCH:
        case BuiltInPolicyType.IDENTITY:
        case BuiltInPolicyType.CLIENT_MATCH: {
            return true;
        }
        case BuiltInPolicyType.COMPOSITE: {
            return policy.children.every((child: AnyPolicy) => isTransferable(child));
        }
        default: {
            return false;
        }
    }
}

/**
 * The grant in the one form a token carries: plain data, its policies the list
 * of restrictions that must all pass. The permission's decision strategy is
 * spent on that list and left out: the evaluator reads one strategy per
 * permission, so the strategy of one grant would otherwise decide another's.
 */
export async function normalizeGrant(input: Grant) : Promise<Grant> {
    const grant = await buildAuthorizationSnapshotGrant(input);

    return {
        permission: pickRecord(grant.permission, [
            'name',
            'realmId',
            'clientId',
        ]),
        realmScope: grant.realmScope,
        policies: readRestrictions(grant),
    };
}

async function resolveOne(grant: Grant, definition: Grant) : Promise<Grant | undefined> {
    try {
        const restrictions = (await normalizeGrant(definition)).policies!
            .filter((policy) => !isPassedByEveryHolder(policy));

        // evaluated under the permission of its definition, as the evaluator does
        const own = await normalizeGrant({ ...grant, permission: definition.permission });

        return { ...own, policies: [...restrictions, ...own.policies!] };
    } catch (e) {
        if (isValidupError(e)) {
            return undefined;
        }

        throw e;
    }
}

/**
 * The widest grants the holder of `grants` may pass on, given the definitions
 * of the permissions. A grant whose permission has no definition or several,
 * or whose policies do not project, is left out.
 */
export async function resolveDelegableGrants(definitions: Grant[], grants: Grant[]) : Promise<Grant[]> {
    // by the evaluator's key: to it, two spellings can be one permission
    const byKey = Map.groupBy(definitions, (entry) => buildPermissionKey(entry.permission));
    const output : Grant[] = [];

    for (const entry of grants) {
        const [definition, ...others] = byKey.get(buildPermissionKey(entry.permission)) ?? [];

        if (!definition || others.length > 0) {
            continue;
        }

        const grant = await resolveOne(entry, definition);
        const isDelegable = grant?.policies!.every((policy) => isTransferable(policy));

        if (grant && isDelegable) {
            output.push(grant);
        }
    }

    return output;
}

/** Whether `parent` covers `child`, both normalized. */
export function isGrantCovered(parent: Grant, child: Grant) : boolean {
    const terms = (grant: Grant) => (grant.policies!.length > 0 ? grant.policies! : [undefined])
        .map((policy) => ({ realmScope: grant.realmScope!, policy }));

    return isGrantEqual(parent, child) &&
        terms(parent).every((held) => terms(child).some((asked) => grantDominates(held, asked)));
}
