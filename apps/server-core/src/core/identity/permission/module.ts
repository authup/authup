/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    PermissionGrant,
    PermissionPolicyBinding,
    PermissionPolicyBindingAggregated,
} from '@authup/access';
import {
    BuiltInPolicyType,
    RealmScope,
    aggregatePermissionPolicyBindings,
    compareRealmScope,
    grantDominates,
    isPermissionPolicyBindingEqual,
    minRealmScope,
    reachesRecord,
} from '@authup/access';
import type { Policy, Role } from '@authup/core-kit';
import { PermissionName, isPolicy } from '@authup/core-kit';
import type { IClientRepository } from '../../entities/client/types.ts';
import type { IRoleRepository } from '../../entities/role/types.ts';
import type { IUserRepository } from '../../entities/user/types.ts';
import type { IIdentityRoleProvider } from '../role/types.ts';
import type {
    IIdentityPermissionProvider,
    IdentityPermissionProviderContext,
    IdentityPermissionSubject,
    IdentityToken,
    ManagedPermission,
    ResolveJunctionGrantResult,
    ResolveJunctionPolicyOptions,
    ResolveManagerGrantResult,
    SourcedPermissionBinding,
    SupersetActor,
} from './types.ts';

export class IdentityPermissionProvider implements IIdentityPermissionProvider {
    protected clientRepository: IClientRepository;

    protected userRepository: IUserRepository;

    protected roleRepository: IRoleRepository;

    protected roleProvider: IIdentityRoleProvider;

    constructor(ctx: IdentityPermissionProviderContext) {
        this.clientRepository = ctx.clientRepository;
        this.userRepository = ctx.userRepository;
        this.roleRepository = ctx.roleRepository;
        this.roleProvider = ctx.roleProvider;
    }

    async isSuperset(
        parent: PermissionPolicyBinding[],
        child: PermissionPolicyBinding[],
        actor: SupersetActor,
    ) : Promise<boolean> {
        const parentAggregated = aggregatePermissionPolicyBindings(parent);
        const childAggregated = aggregatePermissionPolicyBindings(child);

        for (const childItem of childAggregated) {
            const managed = await this.isManagedByActor(childItem, parent, actor);

            if (managed) {
                continue;
            }

            const parentItem = parentAggregated.find(
                (p) => isPermissionPolicyBindingEqual(p, childItem),
            );

            if (!parentItem) {
                return false;
            }

            // Disjunction-aware superset: EVERY child grant must be dominated by SOME parent
            // grant (reach >= AND the parent's policy provably covers the child's — see
            // grantDominates). A child grant the parent cannot match — an unconditional `any`
            // the parent only holds policy-gated, or a policy the parent does not itself hold
            // (#3159) — fails the check; the actor cannot assign more than it holds.
            for (const childGrant of childItem.grants) {
                const dominated = parentItem.grants.some(
                    (parentGrant) => grantDominates(parentGrant, childGrant),
                );

                if (!dominated) {
                    return false;
                }
            }
        }

        return true;
    }

    /**
     * Whether the actor manages a realm- or client-owned permission (#3855)
     * at least as wide as every grant of it the role carries, which the
     * gate cannot see: the gate checks the row, not how far the role reaches.
     */
    protected async isManagedByActor(
        item: PermissionPolicyBindingAggregated,
        parent: PermissionPolicyBinding[],
        actor: SupersetActor,
    ): Promise<boolean> {
        const manager = await this.resolveManagerGrant(parent, item.permission, actor);

        if (!manager) {
            return false;
        }

        return item.grants.every(
            (grant) => compareRealmScope(manager.realmScope, grant.realmScope) >= 0,
        );
    }

    async resolveManagerGrant(
        parent: PermissionPolicyBinding[],
        permission: ManagedPermission,
        actor: SupersetActor,
    ): Promise<ResolveManagerGrantResult | null> {
        if (!permission.realmId && !permission.clientId) {
            return null;
        }

        // Each manager grant is gated on its own, so the reach handed out is
        // that of a grant which itself reaches the row: one passing grant must
        // not vouch for another's wider reach, nor a non-manager grant for a
        // manager grant that does not reach the row.
        const managers = parent
            .map((binding) => ({ binding, grant: aggregatePermissionPolicyBindings([binding])[0]?.grants[0] }))
            .filter((item): item is { binding: PermissionPolicyBinding, grant: PermissionGrant } => !!item.grant &&
                item.binding.permission.name === PermissionName.PERMISSION_UPDATE &&
                !item.binding.permission.realmId &&
                !item.binding.permission.clientId &&
                isManagerGrant(item.grant))
            .sort((a, b) => compareRealmScope(b.grant.realmScope, a.grant.realmScope));

        for (const manager of managers) {
            const reached = await reachesRecord(actor.permissionEvaluator.narrowGrants([manager.binding]), {
                name: PermissionName.PERMISSION_UPDATE,
                realm: permission.realmId ?? null,
                owner: permission.clientId ?? null,
                data: { [BuiltInPolicyType.ATTRIBUTES]: permission },
            });

            if (reached) {
                return { realmScope: manager.grant.realmScope };
            }
        }

        return null;
    }

    async resolveJunctionGrant(
        bindings: PermissionPolicyBinding[],
        options: ResolveJunctionPolicyOptions,
    ): Promise<ResolveJunctionGrantResult> {
        const matching = bindings.filter((b) => {
            if (b.permission.name !== options.name) {
                return false;
            }

            if (typeof options.realmId !== 'undefined') {
                if ((b.permission.realmId ?? null) !== (options.realmId ?? null)) {
                    return false;
                }
            }

            if (typeof options.clientId !== 'undefined') {
                if ((b.permission.clientId ?? null) !== (options.clientId ?? null)) {
                    return false;
                }
            }

            return true;
        });

        if (matching.length === 0) {
            return { realmScope: RealmScope.OWN };
        }

        // Consider EVERY matching grant (a caller omitting realmId/clientId may leave more
        // than one permission-key group); combined with the total ordering in
        // selectGrantForRequest, the selection never depends on grant/repository order.
        const grants = aggregatePermissionPolicyBindings(matching)
            .flatMap((item) => item.grants);

        if (grants.length === 0) {
            return { realmScope: RealmScope.OWN };
        }

        // Select the actor's grant RELATIVE to the requested reach (#3160): the grant that
        // confers the least-restrictive junction once capped to `realmScope` (highest capped
        // reach, policy-free preferred on a tie) — NOT a global "ceiling". A mixed-grant actor
        // (e.g. own+no-policy and any+policy) thus propagates its policy-free own grant for an
        // own request instead of inheriting the wider grant's policy. The selected grant is
        // returned UNCAPPED so the consumer's own cap (`min(requested, realmScope)`) and its
        // "actor is unrestricted-any?" check (which honours an explicit policyId) still hold.
        const requested = options.realmScope ?? RealmScope.OWN;
        const selected = selectGrantForRequest(grants, requested);

        let policy: Policy | undefined;

        if (selected.policy) {
            // The selected grant is policy-restricted but its policy is not a propagatable
            // Policy (e.g. a composite with no id). Fail CLOSED: a `none` reach blocks
            // propagation rather than silently dropping the restriction and widening to an
            // unrestricted grant.
            if (!isPolicy(selected.policy)) {
                return { realmScope: RealmScope.NONE };
            }

            policy = selected.policy;
        }

        return { policy, realmScope: selected.realmScope };
    }

    async getFor(identity: IdentityPermissionSubject) : Promise<PermissionPolicyBinding[]> {
        switch (identity.type) {
            case 'client': {
                return this.getForClient(identity);
            }
            case 'user': {
                return this.getForUser(identity);
            }
            case 'role': {
                return this.getForRole(identity);
            }
        }

        return [];
    }

    /**
     * The grants a token carries (#3597). For a user, a grant owned by a client
     * applies only through that client's tokens: an owned role is dropped with
     * the GLOBAL permissions it carries, and an owned permission however it is
     * held (admin and realm_admin hold every one through their roles). Unowned
     * grants always apply, since an equality here dropped the whole global
     * catalogue once. A token issued to no client narrows nothing.
     */
    async getForToken(token: IdentityToken) : Promise<PermissionPolicyBinding[]> {
        if (!token.sub || !token.sub_kind) {
            return [];
        }

        const identity : IdentityPermissionSubject = { type: token.sub_kind, id: token.sub };

        if (identity.type !== 'user' || !token.client_id) {
            return this.getFor(identity);
        }

        const applies = (clientId?: string | null) => !clientId || clientId === token.client_id;

        const bindings = await this.combineWithRoleBindings(
            this.userRepository.getBoundPermissions(identity.id),
            identity,
            (role) => applies(role.clientId),
        );

        return bindings.filter((binding) => applies(binding.permission.clientId));
    }

    async getSourcedFor(identity: IdentityPermissionSubject) : Promise<SourcedPermissionBinding[]> {
        let direct : Promise<PermissionPolicyBinding[]>;

        switch (identity.type) {
            case 'client': {
                direct = this.clientRepository.getBoundPermissions(identity.id);

                break;
            }
            case 'user': {
                direct = this.userRepository.getBoundPermissions(identity.id);

                break;
            }
            default: {
                return [];
            }
        }

        const [bindings, roles] = await Promise.all([
            direct,
            this.roleProvider.getRolesFor({ type: identity.type, id: identity.id }),
        ]);

        const roleBindings = await Promise.all(roles.map(async (role) => {
            const items = await this.roleRepository.getBoundPermissions(role);

            return items.map((item) : SourcedPermissionBinding => ({ ...item, role }));
        }));

        return [
            ...bindings,
            ...roleBindings.flat(),
        ];
    }

    async getForClient(identity: IdentityPermissionSubject) : Promise<PermissionPolicyBinding[]> {
        return this.combineWithRoleBindings(
            this.clientRepository.getBoundPermissions(identity.id),
            identity,
        );
    }

    async getForUser(identity: IdentityPermissionSubject) : Promise<PermissionPolicyBinding[]> {
        // No client narrowing here: a user owns no client, and the grants a user
        // holds through a token are `getForToken`'s.
        return this.combineWithRoleBindings(
            this.userRepository.getBoundPermissions(identity.id),
            identity,
        );
    }

    async getForRole(identity: IdentityPermissionSubject) : Promise<PermissionPolicyBinding[]> {
        return this.roleRepository.getBoundPermissions(identity.id);
    }

    private async combineWithRoleBindings(
        bindingsPromise: Promise<PermissionPolicyBinding[]>,
        identity: IdentityPermissionSubject,
        keepRole: (role: Role) => boolean = () => true,
    ): Promise<PermissionPolicyBinding[]> {
        const [bindings, roles] = await Promise.all([
            bindingsPromise,
            this.roleProvider.getRolesFor({ type: identity.type, id: identity.id }),
        ]);
        const roleBindings = await this.roleRepository.getBoundPermissionsForMany(roles.filter(keepRole));

        if (roleBindings.length === 0) {
            return bindings;
        }

        return [
            ...bindings,
            ...roleBindings,
        ];
    }
}

/**
 * A grant of the permission-management permission that vouches for
 * delegating what it manages (#3907): a policy-free one, or one bound to
 * exactly one non-inverted `clientMatch` policy, whose holder defines the
 * policies of every permission it passes on. Any other policy-bound grant
 * is held only conditionally and vouches for nothing.
 */
function isManagerGrant(grant: PermissionGrant): boolean {
    if (!grant.policy) {
        return true;
    }

    return grant.policy.type === BuiltInPolicyType.CLIENT_MATCH && !grant.policy.invert;
}

/**
 * Select the held grant that confers the least-restrictive junction for `requested` reach.
 *
 * Each grant is ranked by the reach it can actually confer for THIS request — its own
 * `realmScope` capped to `requested` — so a lower-scoped policy-free grant beats a
 * higher-scoped policy-bound grant when both cap to the same requested reach (the mixed-grant
 * fix, #3160). On equal capped reach, a policy-free grant wins (least restrictive). The
 * ORIGINAL (uncapped) grant is returned: the consumer applies the `min` cap itself, and its
 * uncapped `realmScope`/`policy` drive the "actor is unrestricted-any?" check that decides
 * whether an explicitly-requested `policyId` may stand.
 *
 * The ordering is TOTAL and deterministic (independent of grant/repository order): ties between
 * two policy-bound grants on equal capped reach are broken by higher uncapped reach, then a
 * propagatable policy (one with an id) over an id-less composite that would fail closed, then
 * lexicographic policy id.
 */
function selectGrantForRequest(
    grants: PermissionGrant[],
    requested: `${RealmScope}`,
): PermissionGrant {
    return grants.reduce((best, grant) => (isGrantPreferred(grant, best, requested) ? grant : best));
}

/** True when `candidate` is a strictly better propagation source than `incumbent` for `requested`. */
function isGrantPreferred(
    candidate: PermissionGrant,
    incumbent: PermissionGrant,
    requested: `${RealmScope}`,
): boolean {
    const byCapped = compareRealmScope(
        minRealmScope([candidate.realmScope, requested]),
        minRealmScope([incumbent.realmScope, requested]),
    );

    if (byCapped !== 0) {
        return byCapped > 0;
    }

    // Least restrictive: a policy-free grant beats a policy-bound one on equal capped reach.
    if (!candidate.policy !== !incumbent.policy) {
        return !candidate.policy;
    }

    // Deterministic tie-break for two policy-bound grants on equal capped reach.
    const byUncapped = compareRealmScope(candidate.realmScope, incumbent.realmScope);

    if (byUncapped !== 0) {
        return byUncapped > 0;
    }

    // Prefer a propagatable policy (has an id) over an id-less composite that would fail closed.
    const candidateId = candidate.policy && isPolicy(candidate.policy) ? candidate.policy.id : undefined;
    const incumbentId = incumbent.policy && isPolicy(incumbent.policy) ? incumbent.policy.id : undefined;

    if (candidateId !== incumbentId) {
        if (typeof candidateId === 'undefined') {
            return false;
        }

        if (typeof incumbentId === 'undefined') {
            return true;
        }

        return candidateId < incumbentId;
    }

    return false;
}
