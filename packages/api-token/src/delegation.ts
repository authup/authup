/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    API_TOKEN_IDENTITY_TYPE,
    BuiltInPolicyType,
    RealmScope,
    aggregateGrants,
    grantDominates,
    isGrantEqual,
    projectGrant,
} from '@authup/access';
import type { AnyPolicy, AuthorizationSnapshot, Grant } from '@authup/access';
import { DecisionStrategy } from '@authup/kit';
import { isValidupError } from 'validup';
import type { ApiTokenCreator, ApiTokenTarget } from './types.ts';

/**
 * A creator may pass on a grant only where the token provably never passes a
 * check the creator would fail:
 *
 * - The token's grant names the same permission, reaches no further and carries
 *   every restriction of ONE of the creator's grants. It may add more.
 * - The restrictions of a grant are its own policies and those of the
 *   permission's definition, except the two every holder of the grant passes:
 *   the check that a grant is held and an identity check naming no type.
 * - A restriction that reads who asks (an identity type, a client) decides the
 *   same only for a token acting as its creator. For any other token such a
 *   grant cannot be passed on. The realm is the one part of an identity that
 *   token may share, so one of another realm only gets what reaches every realm
 *   and compares none.
 * - A token with an owner creates no token: its child would outlast the check
 *   of the owner and the revocation. Only a login creates a token acting as it.
 *
 * Restrictions are compared by configuration alone, after `projectGrant` left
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

/** What of the creator's identity the token has too. */
type Shared = { isIdentity: boolean, isRealm: boolean };

/** Whether the policy decides the same for a token as for its creator. */
function isTransferable(policy: AnyPolicy, shared: Shared) : boolean {
    switch (policy.type) {
        case BuiltInPolicyType.ATTRIBUTES:
        case BuiltInPolicyType.ATTRIBUTE_NAMES:
        case BuiltInPolicyType.DATE:
        case BuiltInPolicyType.TIME: {
            return true;
        }
        case BuiltInPolicyType.REALM_MATCH: {
            return shared.isRealm;
        }
        case BuiltInPolicyType.IDENTITY:
        case BuiltInPolicyType.CLIENT_MATCH: {
            return shared.isIdentity || isIdentityOfAnyType(policy);
        }
        case BuiltInPolicyType.COMPOSITE: {
            return policy.children.every((child: AnyPolicy) => isTransferable(child, shared));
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
    const grant = await projectGrant(input);
    const {
        name,
        realmId,
        clientId,
    } = grant.permission;

    return {
        permission: {
            name,
            realmId,
            clientId,
        },
        realmScope: grant.realmScope,
        policies: readRestrictions(grant),
    };
}

async function resolveOne(grant: Grant, definitions: Grant[]) : Promise<Grant | undefined> {
    const [definition, ...others] = definitions.filter((entry) => isGrantEqual(entry, grant));

    if (!definition || others.length > 0) {
        return undefined;
    }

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

function canCreate(creator: ApiTokenCreator, isOwned: boolean) : boolean {
    const { identity, token } = creator;

    if (token) {
        return !isOwned && identity.type === API_TOKEN_IDENTITY_TYPE;
    }

    return !isOwned || identity.type === 'user' || identity.type === 'client';
}

/** The widest grants the creator may pass on to the token. */
export async function resolveDelegableGrants(creator: ApiTokenCreator, target: ApiTokenTarget) : Promise<Grant[]> {
    const { identity, snapshot } = creator;
    const isOwned = !!target.isOwned;

    if (!canCreate(creator, isOwned)) {
        return [];
    }

    const shared : Shared = {
        isIdentity: isOwned,
        isRealm: isOwned || (
            (identity.realmId ?? undefined) === target.realmId &&
            (identity.realmName ?? undefined) === target.realmName
        ),
    };

    const output : Grant[] = [];

    for (const entry of snapshot.grants ?? []) {
        const grant = await resolveOne(entry, snapshot.definitions);

        if (!grant || (!shared.isRealm && grant.realmScope !== RealmScope.ANY)) {
            continue;
        }

        const isDelegable = grant.policies!.every((policy) => isTransferable(policy, shared));

        if (isDelegable) {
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

/** The snapshot of a token: each permission it names demands one of its grants. */
export function buildTokenSnapshot(grants: Grant[]) : AuthorizationSnapshot {
    return {
        definitions: aggregateGrants(grants).map(({ permission }) => ({
            permission,
            policies: [{ type: BuiltInPolicyType.PERMISSION_BINDING }],
        })),
        grants,
    };
}
