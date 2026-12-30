/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { PermissionGrant } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    RealmScope,
    grantDominates,
} from '../../../src/index.ts';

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
