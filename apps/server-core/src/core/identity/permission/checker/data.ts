/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityPolicyData, PermissionPolicyBinding } from '@authup/access';
import type { Identity } from '@authup/core-kit';
import { BuiltInPolicyType, evaluateRecord } from '@authup/access';
import { IdentityType, PermissionName } from '@authup/core-kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import { isObject, isUUID } from '@authup/kit';
import type { ActorContext } from '@authup/server-kit';
import type { IIdentityResolver } from '../../resolver/types.ts';
import { toIdentityPolicyData } from '../identity-policy-data.ts';
import type { IIdentityPermissionProvider } from '../types.ts';

export type PermissionCheckerDataContext = {
    identityResolver: IIdentityResolver,
    identityPermissionProvider: Pick<IIdentityPermissionProvider, 'getFor'>,
};

export type PermissionCheckerDataOptions = {
    /**
     * Evaluate an identity as authup stores it rather than as the data gives
     * it: only `type` and `id` are read off the data, realm and client come
     * from the stored subject (the actor's own from the request). For a
     * caller that names a subject by reference, like an AuthZEN request.
     */
    storedIdentity?: boolean,
};

export type PermissionCheckerData = {
    data: Record<string, any>,
    /**
     * The check names a stored subject that is deactivated. Its identity is
     * evaluated holding no grants; a permission check denies it outright,
     * since a permission asking for no grant would pass it otherwise.
     */
    inactive: boolean,
};

/**
 * The data a permission or policy check evaluates, decided by its own
 * `identity` key (#3604):
 *
 * - absent: the actor's identity, whenever one resolved; its grants are
 *   the actor's own (`actor.grants`), which the HTTP routes scope-gate, so a
 *   token without `global` is checked as its identity holding none;
 * - `null`: no identity at all;
 * - the actor's own identity: that identity, as given;
 * - any other identity: that identity, as given, once the actor may check
 *   for it (see `authorizeCheckFor`).
 *
 * The grants of whichever identity that is ride on it (`identity.grants`),
 * always loaded here: a caller-supplied value is overwritten, since the
 * grants are what the binding evaluator decides on.
 */
export async function buildPermissionCheckerData(
    data: Record<string, any>,
    actor: ActorContext,
    ctx: PermissionCheckerDataContext,
    options: PermissionCheckerDataOptions = {},
) : Promise<PermissionCheckerData> {
    const output = { ...data };

    const own = toIdentityPolicyData(actor.identity);
    const identity = output[BuiltInPolicyType.IDENTITY];

    if (typeof identity === 'undefined') {
        if (own) {
            output[BuiltInPolicyType.IDENTITY] = {
                ...own,
                grants: await loadCheckerGrants(own, own, actor, ctx),
            };
        }

        return { data: output, inactive: false };
    }

    if (identity === null) {
        return { data: output, inactive: false };
    }

    let inactive = false;
    let evaluated : IdentityPolicyData = identity;

    if (isOwnIdentity(identity, own)) {
        if (options.storedIdentity) {
            evaluated = own!;
        }
    } else {
        const subject = await authorizeCheckFor(identity, own, actor, ctx.identityResolver);

        inactive = !subject.data.active;

        if (options.storedIdentity) {
            evaluated = toIdentityPolicyData(subject)!;
        }
    }

    output[BuiltInPolicyType.IDENTITY] = {
        ...evaluated,
        grants: inactive ? [] : await loadCheckerGrants(evaluated, own, actor, ctx),
    };

    return { data: output, inactive };
}

function isOwnIdentity(identity: unknown, own: IdentityPolicyData | undefined) : boolean {
    return !!own &&
        isObject(identity) &&
        identity.type === own.type &&
        identity.id === own.id;
}

/**
 * Checking for anyone but the actor needs PERMISSION_CHECK, evaluated for the
 * actor with the subject's STORED realm under `realmMatch`. The check data
 * belongs to the permission or policy being checked, so none of it reaches
 * this gate. The grant lookup loads by id alone, so a realm written into the
 * data could not bound the gate either. The gate is pre-evaluated before the
 * subject is looked up, so a caller holding no grant learns nothing about
 * which subjects exist. The subject is named by UUID, since names repeat
 * across realms.
 */
async function authorizeCheckFor(
    identity: unknown,
    own: IdentityPolicyData | undefined,
    actor: ActorContext,
    identityResolver: IIdentityResolver,
) : Promise<Identity> {
    if (
        !isObject(identity) ||
        !Object.values(IdentityType).includes(identity.type) ||
        typeof identity.id !== 'string' ||
        !isUUID(identity.id)
    ) {
        throw new ValidationError('The identity to check for must name a user or a client by type and id (UUID).');
    }

    await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_CHECK });

    const subject = await identityResolver.resolveById(identity.type, identity.id);

    if (!subject) {
        throw new EntityNotFoundError();
    }

    await evaluateRecord(actor.permissionEvaluator, {
        name: PermissionName.PERMISSION_CHECK,
        realm: subject.data.realmId ?? null,
        data: own ? { [BuiltInPolicyType.IDENTITY]: own } : {},
    });

    return subject;
}

/**
 * The grants a check evaluates: the actor's own, as its request resolved them
 * (#3597: a token's grants are narrowed to its client), when the check
 * evaluates the actor, so the route answers what the actor's gates decide;
 * any other subject's as stored. Only called once the identity is known to be
 * the actor's or authorized by `authorizeCheckFor`, which validated its shape.
 */
function loadCheckerGrants(
    identity: IdentityPolicyData,
    own: IdentityPolicyData | undefined,
    actor: ActorContext,
    ctx: PermissionCheckerDataContext,
) : Promise<PermissionPolicyBinding[]> {
    if (actor.grants && isOwnIdentity(identity, own)) {
        return actor.grants();
    }

    return ctx.identityPermissionProvider.getFor(identity);
}
