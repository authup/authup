/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AnyPolicy } from '../../policy/index.ts';
import type { DecisionStrategy } from '@authup/kit';
import type { RealmScope } from '../../realm-scope/index.ts';

export type BasePermission = {
    name: string;
    clientId?: string | null,
    realmId?: string | null,
    decisionStrategy?: `${DecisionStrategy}` | null
};

/**
 * A grant in its raw form: it names its permission and carries that grant's policies and realm
 * reach, as loaded from a role/identity junction. `aggregateGrants` groups these per permission
 * into a `GrantAggregate` (the lossless disjunction of grants).
 */
export type Grant = {
    permission: BasePermission,
    policies?: AnyPolicy[],
    /**
     * Relative realm reach of this grant (none/own/ownOrNull/any). Absent coerces to the
     * most restrictive `own` (fail-closed). NOT part of the grant identity key
     * (see isGrantEqual).
     */
    realmScope?: `${RealmScope}`,
};

/**
 * A grant in its grouped form, one entry of a `GrantAggregate`: the permission is named by the
 * group, the realm reach is normalized and the policies are folded into one. A disjunction-aware
 * consumer ORs `realmScopeMatches(realmScope) ∧ policy` across the grants of a permission.
 */
export type PermissionGrant = {
    /** Relative realm reach (none/own/ownOrNull/any), normalized — fail-closed default `own`. */
    realmScope: `${RealmScope}`,
    /**
     * The grant's policy: the raw junction policy (its `id` preserved, for propagation) for a
     * single-policy grant, a composite for a multi-policy (Layer-1) binding, or `undefined`
     * when the grant carries no restriction.
     */
    policy?: AnyPolicy,
};

/**
 * A permission together with every grant of it, the output of `aggregateGrants`. It carries no
 * top-level realm reach or policies: the access decision is the OR over `grants`.
 */
export type GrantAggregate = {
    permission: BasePermission,
    grants: PermissionGrant[],
};

export type GrantCompareOptions = {
    /**
     * The policy properties that do not affect evaluation, such as the name,
     * the description or the timestamps a stored policy carries. They are
     * left out when two policies are compared, at every level of a tree, so
     * two policies that differ only in them count as the same. A policy's
     * `id` is always left out.
     *
     * Every property named here MUST be one no evaluator reads: naming one
     * that is read makes two different policies count as the same, which
     * lets a grant cover one it does not. A property that is not named is
     * compared, which can only refuse.
     */
    ignore?: readonly string[],
};
