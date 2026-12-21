/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { Grant, PermissionGrant } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    RealmScope,
    aggregateGrants,
    grantDominates,
    isGrantEqual,
} from '../../../src/index.ts';

// The fields of a stored policy the caller names as not affecting evaluation, as the server does
// for its own records.
const STORED_POLICY_FIELDS = ['pathId', 'path'];

// Mirrors IdentityPermissionProvider.isSuperset over the aggregated disjunction: every child
// grant must be dominated by some parent grant (reach >= AND policy provably covered). Uses the
// shared `grantDominates` so the test cannot drift from production domination semantics.
function isSupersetPolicyAware(
    parentBindings: Grant[],
    childBindings: Grant[],
): boolean {
    const parentAggregated = aggregateGrants(parentBindings);
    const childAggregated = aggregateGrants(childBindings);

    for (const childItem of childAggregated) {
        const parentItem = parentAggregated.find((p) => isGrantEqual(p, childItem));

        if (!parentItem) {
            return false;
        }

        for (const childGrant of childItem.grants) {
            const dominated = parentItem.grants.some(
                (parentGrant) => grantDominates(parentGrant, childGrant, { ignore: STORED_POLICY_FIELDS }),
            );

            if (!dominated) {
                return false;
            }
        }
    }

    return true;
}

describe('escalation prevention', () => {
    const realmBoundPolicy = {
        type: BuiltInPolicyType.ATTRIBUTES,
        id: 'realm-bound-id',
    };

    // Two genuinely different restrictions (disjoint `attributes` queries). "Different policy"
    // means different CONFIGURATION, not merely a different id — the value-compare strips id.
    const policyDeptX = {
        type: BuiltInPolicyType.ATTRIBUTES,
        id: 'policy-department-x',
        query: { department: 'x' },
    };
    const policyDeptY = {
        type: BuiltInPolicyType.ATTRIBUTES,
        id: 'policy-department-y',
        query: { department: 'y' },
    };

    it('should allow: unrestricted actor assigning unrestricted role', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' } },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should allow: unrestricted actor assigning restricted role', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' } },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should block: restricted actor assigning unrestricted role', () => {
        const parent: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
            },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should allow: restricted actor assigning equally restricted role', () => {
        const parent: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should allow: identical restrictions filed in different folders', () => {
        const build = (id: string, folder: Record<string, unknown>): Grant[] => {
            const policy = {
                type: BuiltInPolicyType.COMPOSITE,
                id,
                ...folder,
                children: [{
                    ...policyDeptX,
                    id: `${id}-child`,
                    ...folder,
                }],
            };

            return [{ permission: { name: 'user_read' }, policies: [policy] }];
        };

        const filed = build('policy-a', { pathId: 'folder-a', path: { id: 'folder-a', path: 'forum' } });

        expect(isSupersetPolicyAware(filed, build('policy-b', {
            pathId: 'folder-b',
            path: { id: 'folder-b', path: 'billing' },
        }))).toBe(true);
        expect(isSupersetPolicyAware(filed, build('policy-c', { pathId: null }))).toBe(true);
    });

    it('should allow: same policy by id even as distinct objects (identity, not reference)', () => {
        const parentPolicy = { type: BuiltInPolicyType.ATTRIBUTES, id: 'realm-bound-id' };
        const childPolicy = { type: BuiltInPolicyType.ATTRIBUTES, id: 'realm-bound-id' };

        const parent: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [parentPolicy],
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [childPolicy],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    // --- #3159: policy CONTENT matters — two differently-configured grants must not dominate ---

    it('should block: restricted actor assigning a role restricted by a DIFFERENT policy', () => {
        // Actor reaches only `department=X`; target confers `department=Y`. Both are policy-bound,
        // but on disjoint scopes — the actor must NOT be able to confer reach it does not hold.
        const parent: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyDeptX],
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyDeptY],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should block: differing policies even when the actor reaches further (any vs own)', () => {
        // Wider realm reach does not excuse a non-matching policy — domination needs BOTH.
        const parent: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyDeptX],
                realmScope: RealmScope.ANY,
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyDeptY],
                realmScope: RealmScope.OWN,
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should allow: distinct policy rows with identical configuration (value-compare, different id)', () => {
        // Two SEPARATE policy rows (different id) encoding the same restriction = same predicate,
        // so the actor genuinely holds what it confers. id differs; structural config is identical.
        const policyRow1 = {
            type: BuiltInPolicyType.ATTRIBUTES,
            id: 'row-1',
            query: { department: 'x' },
        };
        const policyRow2 = {
            type: BuiltInPolicyType.ATTRIBUTES,
            id: 'row-2',
            query: { department: 'x' },
        };

        const parent: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyRow1],
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyRow2],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should allow: a matching policy grant dominates even when another actor grant differs', () => {
        // Disjunction: the actor holds department=X AND department=Y on user_update; assigning a
        // department=Y role is fine because the department=Y grant dominates it (X need not).
        const parent: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyDeptX],
            },
            {
                permission: { name: 'user_update' },
                policies: [policyDeptY],
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_update' },
                policies: [policyDeptY],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should block: actor missing a permission the role has', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' } },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
            { permission: { name: 'user_write' } },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should allow: actor with both restricted and unrestricted bindings (merge = unrestricted)', () => {
        const parent: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
            },
            { permission: { name: 'user_read' } }, // unrestricted via another role
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should block: actor has restricted binding, target has unrestricted (even with multiple actor bindings)', () => {
        const parent: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
            },
            {
                permission: { name: 'user_read' },
                policies: [{
                    type: BuiltInPolicyType.IDENTITY,
                    id: 'other',
                }],
            },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should handle multiple permissions correctly', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' } },
            {
                permission: { name: 'user_write' },
                policies: [realmBoundPolicy],
            },
            { permission: { name: 'role_read' } },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
            {
                permission: { name: 'user_write' },
                policies: [realmBoundPolicy],
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should block: one permission restricted in parent but unrestricted in child', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' } },
            {
                permission: { name: 'user_write' },
                policies: [realmBoundPolicy],
            },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' } },
            { permission: { name: 'user_write' } }, // unrestricted in target
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    // --- realmScope disjunction (#3155): reach is paired with policy PER grant ---

    it('should block: mixed-grant actor (own no-policy + any policy) assigning an unconditional any role', () => {
        // The actor's `any` reach is gated by a policy; it does NOT hold unconditional `any`,
        // so it must not assign a role granting unconditional (any, no-policy). (No collapsed
        // fold can confer this — the child `any` grant is dominated by no parent grant.)
        const parent: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.OWN },
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
                realmScope: RealmScope.ANY,
            },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.ANY },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should allow: mixed-grant actor assigning an own no-policy role (own grant dominates)', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.OWN },
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
                realmScope: RealmScope.ANY,
            },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.OWN },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should allow: mixed-grant actor assigning an any policy-bound role (any+policy grant dominates)', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.OWN },
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
                realmScope: RealmScope.ANY,
            },
        ];
        const child: Grant[] = [
            {
                permission: { name: 'user_read' },
                policies: [realmBoundPolicy],
                realmScope: RealmScope.ANY,
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(true);
    });

    it('should block: own-scoped actor assigning an any-scoped role (insufficient reach)', () => {
        const parent: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.OWN },
        ];
        const child: Grant[] = [
            { permission: { name: 'user_read' }, realmScope: RealmScope.ANY },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });

    it('should respect permission identity: same name, different realmId', () => {
        const parent: Grant[] = [
            {
                permission: {
                    name: 'user_read',
                    realmId: 'realm-a',
                },
            },
        ];
        const child: Grant[] = [
            {
                permission: {
                    name: 'user_read',
                    realmId: 'realm-b',
                },
            },
        ];

        expect(isSupersetPolicyAware(parent, child)).toBe(false);
    });
});

// Direct contract of the per-grant domination primitive used by isSuperset. realmScope is held
// equal so each case isolates the policy-content decision (the #3159 crux), except where noted.
describe('grantDominates', () => {
    const own = RealmScope.OWN;
    // Two differently-CONFIGURED attributes policies (disjoint queries), not just different ids.
    const policyA: PermissionGrant['policy'] = {
        type: BuiltInPolicyType.ATTRIBUTES,
        id: 'a',
        query: { department: 'x' },
    } as any;
    const policyB: PermissionGrant['policy'] = {
        type: BuiltInPolicyType.ATTRIBUTES,
        id: 'b',
        query: { department: 'y' },
    } as any;

    it('dominates when both grants are unrestricted at equal reach', () => {
        expect(grantDominates({ realmScope: own }, { realmScope: own })).toBe(true);
    });

    it('an unrestricted parent dominates a restricted child', () => {
        expect(grantDominates({ realmScope: own }, { realmScope: own, policy: policyA })).toBe(true);
    });

    it('a restricted parent does NOT dominate an unrestricted child', () => {
        expect(grantDominates({ realmScope: own, policy: policyA }, { realmScope: own })).toBe(false);
    });

    it('dominates when both reference the same persisted policy (same id)', () => {
        expect(grantDominates(
            { realmScope: own, policy: { type: BuiltInPolicyType.ATTRIBUTES, id: 'a' } as any },
            { realmScope: own, policy: { type: BuiltInPolicyType.ATTRIBUTES, id: 'a' } as any },
        )).toBe(true);
    });

    it('dominates two distinct rows (different id) with identical config (value-compare)', () => {
        expect(grantDominates(
            {
                realmScope: own,
                policy: {
                    type: BuiltInPolicyType.ATTRIBUTES,
                    id: 'r1',
                    query: { department: 'x' },
                } as any,
            },
            {
                realmScope: own,
                policy: {
                    type: BuiltInPolicyType.ATTRIBUTES,
                    id: 'r2',
                    query: { department: 'x' },
                } as any,
            },
        )).toBe(true);
    });

    it('does NOT dominate two policies with different configuration', () => {
        // Same type, disjoint queries — a shared type is not equivalence (department=X vs =Y).
        expect(grantDominates({ realmScope: own, policy: policyA }, { realmScope: own, policy: policyB })).toBe(false);
    });

    it('dominates id-less policies with identical config (value-compare handles missing id)', () => {
        expect(grantDominates(
            { realmScope: own, policy: { type: BuiltInPolicyType.COMPOSITE, children: [policyA] } as any },
            { realmScope: own, policy: { type: BuiltInPolicyType.COMPOSITE, children: [policyA] } as any },
        )).toBe(true);
    });

    it('does NOT dominate id-less policies whose config differs (fail closed)', () => {
        expect(grantDominates(
            { realmScope: own, policy: { type: BuiltInPolicyType.COMPOSITE, children: [policyA] } as any },
            { realmScope: own, policy: { type: BuiltInPolicyType.COMPOSITE, children: [policyB] } as any },
        )).toBe(false);
    });

    describe('ignore', () => {
        const stored = (id: string, name: string, department: string) : PermissionGrant['policy'] => ({
            type: BuiltInPolicyType.ATTRIBUTES,
            id,
            name,
            query: { department },
        });

        it('compares a property that is not named, so two stored policies differing in it are distinct', () => {
            expect(grantDominates(
                { realmScope: own, policy: stored('r1', 'first', 'x') },
                { realmScope: own, policy: stored('r2', 'second', 'x') },
            )).toBe(false);
        });

        it('leaves out a named property, so two stored policies with identical settings dominate', () => {
            expect(grantDominates(
                { realmScope: own, policy: stored('r1', 'first', 'x') },
                { realmScope: own, policy: stored('r2', 'second', 'x') },
                { ignore: ['name'] },
            )).toBe(true);
        });

        it('still does NOT dominate when the settings differ', () => {
            expect(grantDominates(
                { realmScope: own, policy: stored('r1', 'first', 'x') },
                { realmScope: own, policy: stored('r2', 'second', 'y') },
                { ignore: ['name'] },
            )).toBe(false);
        });

        it('leaves out a named property at every level of a tree', () => {
            const tree = (id: string, name: string) : PermissionGrant['policy'] => ({
                type: BuiltInPolicyType.COMPOSITE,
                id,
                name,
                children: [stored(`${id}-child`, `${name}-child`, 'x')],
            });

            expect(grantDominates(
                { realmScope: own, policy: tree('r1', 'first') },
                { realmScope: own, policy: tree('r2', 'second') },
                { ignore: ['name'] },
            )).toBe(true);
        });

        it('never mistakes a key inside the settings for the named property', () => {
            const byName = (id: string, name: string) : PermissionGrant['policy'] => ({
                type: BuiltInPolicyType.ATTRIBUTES,
                id,
                query: { name },
            });

            expect(grantDominates(
                { realmScope: own, policy: byName('r1', 'alice') },
                { realmScope: own, policy: byName('r2', 'bob') },
                { ignore: ['name'] },
            )).toBe(false);
        });
    });

    it('does NOT dominate when the parent reaches less far, even for the same policy', () => {
        expect(grantDominates(
            { realmScope: own, policy: policyA },
            { realmScope: RealmScope.ANY, policy: policyA },
        )).toBe(false);
    });

    it('a wider ownOrNull parent dominates an own child; the reverse does not (ordered reach)', () => {
        expect(grantDominates(
            { realmScope: RealmScope.OWN_OR_NULL },
            { realmScope: own },
        )).toBe(true);
        expect(grantDominates(
            { realmScope: own },
            { realmScope: RealmScope.OWN_OR_NULL },
        )).toBe(false);
    });
});
