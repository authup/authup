/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { DecisionStrategy } from '@authup/kit';
import type { PermissionPolicyBinding, RealmScope } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    IdentityPermissionBindingPolicyEvaluator,
    LocalPolicyDecisionPoint,
    PermissionError,
    PermissionEvaluator,
    PermissionMemoryProvider,
    PolicyDefaultEvaluators,
    PolicyEngine,
    definePolicyData,
    definePolicyWithType,
} from '../../../src/index.ts';

const identityData = {
    type: 'user',
    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
    realmId: 'c641912c-21e5-4cb4-84b6-169e2b2bb023',
};

const attributesPolicy = definePolicyWithType(BuiltInPolicyType.ATTRIBUTES, { query: { name: { $eq: 'admin' } } });

const abilities : PermissionPolicyBinding[] = [
    {
        permission: { name: 'user_edit' },
        policies: [attributesPolicy],
    },
    {
        permission: { name: 'user_view' },
        policies: [
            definePolicyWithType(BuiltInPolicyType.IDENTITY, { types: ['client'] }),
        ],
    },
    {
        // NOT(attributes AND identity) — the issue #3286 inversion regression.
        permission: { name: 'user_remove' },
        policies: [
            definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                invert: true,
                decisionStrategy: DecisionStrategy.UNANIMOUS,
                children: [
                    attributesPolicy,
                    definePolicyWithType(BuiltInPolicyType.IDENTITY, { types: ['user'] }),
                ],
            }),
        ],
    },
];

const evaluator = new PermissionEvaluator({
    provider: new PermissionMemoryProvider(abilities),
    policyEngine: new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] }),
});

describe('src/permission/evaluator (derived pre-gate)', () => {
    it('should permit a pending attributes policy at the pre-gate', async () => {
        await expect(evaluator.preEvaluate({ name: 'user_edit' }))
            .resolves.toBeUndefined();
    });

    it('should deny a pending attributes policy on full evaluation', async () => {
        await expect(evaluator.evaluate({ name: 'user_edit' }))
            .rejects.toBeInstanceOf(PermissionError);
    });

    it('should settle an attributes policy once the data is present', async () => {
        await expect(evaluator.evaluate({
            name: 'user_edit',
            data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: { name: 'admin' } }),
        })).resolves.toBeUndefined();

        await expect(evaluator.evaluate({
            name: 'user_edit',
            data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: { name: 'guest' } }),
        })).rejects.toBeInstanceOf(PermissionError);
    });

    it('should deny a settled-false identity policy at the pre-gate', async () => {
        await expect(evaluator.preEvaluate({
            name: 'user_view',
            data: definePolicyData({ [BuiltInPolicyType.IDENTITY]: identityData }),
        })).rejects.toBeInstanceOf(PermissionError);
    });

    it('should permit a pending identity policy at the pre-gate', async () => {
        await expect(evaluator.preEvaluate({ name: 'user_view' }))
            .resolves.toBeUndefined();
    });

    // Regression (issue #3286): the former exclusion-list pre-gate masked the
    // attributes child to `true` and evaluated NOT(identity) — a spurious settled
    // deny for a satisfying identity. Tri-state keeps the tree pending instead.
    it('should not spuriously deny an inverted composite at the pre-gate', async () => {
        await expect(evaluator.preEvaluate({
            name: 'user_remove',
            data: definePolicyData({ [BuiltInPolicyType.IDENTITY]: identityData }),
        })).resolves.toBeUndefined();
    });

    it('should keep full semantics for the inverted composite', async () => {
        // NOT(false AND true) => allow
        await expect(evaluator.evaluate({
            name: 'user_remove',
            data: definePolicyData({
                [BuiltInPolicyType.IDENTITY]: identityData,
                [BuiltInPolicyType.ATTRIBUTES]: { name: 'guest' },
            }),
        })).resolves.toBeUndefined();

        // NOT(true AND true) => deny
        await expect(evaluator.evaluate({
            name: 'user_remove',
            data: definePolicyData({
                [BuiltInPolicyType.IDENTITY]: identityData,
                [BuiltInPolicyType.ATTRIBUTES]: { name: 'admin' },
            }),
        })).rejects.toBeInstanceOf(PermissionError);
    });

    it('should keep explicit policy exclusion functional', async () => {
        await expect(evaluator.evaluate({
            name: 'user_edit',
            options: { policiesExcluded: [BuiltInPolicyType.ATTRIBUTES] },
        })).resolves.toBeUndefined();
    });
});

// A policy that could not be evaluated is no pass at either gate: the pre-gate
// permits pending only, and `invert` never turns the failure into a pass.
describe('src/permission/evaluator (not evaluable)', () => {
    const unregistered = { type: 'unregistered' };
    const bindings : PermissionPolicyBinding[] = [
        {
            // the shape of `system.default`
            permission: { name: 'user_read' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [
                        definePolicyWithType(BuiltInPolicyType.IDENTITY, {}),
                        definePolicyWithType(BuiltInPolicyType.PERMISSION_BINDING, {}),
                    ],
                }),
            ],
        },
        {
            permission: { name: 'user_create' },
            policies: [unregistered],
        },
        {
            permission: { name: 'user_delete' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [unregistered],
                }),
            ],
        },
        {
            permission: { name: 'user_update' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.AFFIRMATIVE,
                    children: [attributesPolicy, unregistered],
                }),
            ],
        },
        {
            permission: { name: 'user_restore' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [attributesPolicy, unregistered],
                }),
            ],
        },
        {
            // not(attributes or unknown): never a pass, whatever the row
            permission: { name: 'nested_affirmative' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [
                        definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                            decisionStrategy: DecisionStrategy.AFFIRMATIVE,
                            children: [attributesPolicy, unregistered],
                        }),
                    ],
                }),
            ],
        },
        {
            // not(attributes and unknown): a pass exactly where the attributes fail
            permission: { name: 'nested_unanimous' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [
                        definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                            decisionStrategy: DecisionStrategy.UNANIMOUS,
                            children: [attributesPolicy, unregistered],
                        }),
                    ],
                }),
            ],
        },
    ];

    const bindingEvaluator = new PermissionEvaluator({
        provider: new PermissionMemoryProvider(bindings),
        policyEngine: new PolicyEngine({
            decisionPoints: [new LocalPolicyDecisionPoint({
                ...PolicyDefaultEvaluators,
                [BuiltInPolicyType.PERMISSION_BINDING]: new IdentityPermissionBindingPolicyEvaluator(),
            })],
        }),
    });

    it('should deny an anonymous caller at the pre-gate of a binding check', async () => {
        await expect(bindingEvaluator.preEvaluate({ name: 'user_read' }))
            .rejects.toBeInstanceOf(PermissionError);
    });

    it.each([
        ['an unregistered policy type', 'user_create'],
        ['an inverted composite over an unregistered policy type', 'user_delete'],
        ['an inverted composite over a pending and an unregistered policy type', 'user_update'],
    ])('should deny %s at both gates', async (_label, name) => {
        await expect(bindingEvaluator.preEvaluate({ name }))
            .rejects.toBeInstanceOf(PermissionError);

        await expect(bindingEvaluator.evaluate({ name }))
            .rejects.toBeInstanceOf(PermissionError);

        await expect(bindingEvaluator.evaluate({
            name,
            data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: { name: 'guest' } }),
        })).rejects.toBeInstanceOf(PermissionError);
    });

    const allows = (name: string, row: Record<string, any>) => bindingEvaluator.evaluate({
        name,
        data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: row }),
    }).then(() => true, () => false);

    // The pre-gate must never deny what the full evaluation allows once the
    // pending data arrives: a pending child decides these trees, whatever the
    // unevaluable sibling adds.
    it.each([
        ['an inverted unanimous composite over a pending and an unregistered policy type', 'user_restore'],
        ['a negated unanimous node over a pending and an unregistered policy type', 'nested_unanimous'],
    ])('should permit %s at the pre-gate', async (_label, name) => {
        await expect(bindingEvaluator.preEvaluate({ name }))
            .resolves.toBeUndefined();

        await expect(bindingEvaluator.evaluate({ name }))
            .rejects.toBeInstanceOf(PermissionError);

        expect(await allows(name, { name: 'guest' })).toBe(true);
        expect(await allows(name, { name: 'admin' })).toBe(false);
    });

    it('should deny a negated affirmative node over a pending and an unregistered policy type at both gates', async () => {
        await expect(bindingEvaluator.preEvaluate({ name: 'nested_affirmative' }))
            .rejects.toBeInstanceOf(PermissionError);

        expect(await allows('nested_affirmative', { name: 'guest' })).toBe(false);
        expect(await allows('nested_affirmative', { name: 'admin' })).toBe(false);
    });
});

// The resource realm is data the pre-gate does not have yet. A reach that
// passed there for want of it is no evaluation, so an inverted ancestor must
// not settle a deny the row's realm overturns.
describe('src/permission/evaluator (realm reach at the pre-gate)', () => {
    const foreignRealmId = 'f1a0c3a4-3c0a-4a43-9f5b-6c1f6b0d6a11';

    const reachDefinitions : PermissionPolicyBinding[] = [
        {
            permission: { name: 'not_held' },
            policies: [definePolicyWithType(BuiltInPolicyType.PERMISSION_BINDING, { invert: true })],
        },
        {
            permission: { name: 'held' },
            policies: [definePolicyWithType(BuiltInPolicyType.PERMISSION_BINDING, {})],
        },
        {
            permission: { name: 'out_of_reach' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [definePolicyWithType(BuiltInPolicyType.REALM_MATCH, { scope: 'own' })],
                }),
            ],
        },
        {
            permission: { name: 'not_everywhere' },
            policies: [
                definePolicyWithType(BuiltInPolicyType.COMPOSITE, {
                    invert: true,
                    decisionStrategy: DecisionStrategy.UNANIMOUS,
                    children: [definePolicyWithType(BuiltInPolicyType.REALM_MATCH, { scope: 'any', invert: true })],
                }),
            ],
        },
    ];

    const reachDecisionPoint = new LocalPolicyDecisionPoint(PolicyDefaultEvaluators);

    reachDecisionPoint.registerEvaluator(
        BuiltInPolicyType.PERMISSION_BINDING,
        new IdentityPermissionBindingPolicyEvaluator(),
    );

    const reachEngine = new PolicyEngine({ decisionPoints: [reachDecisionPoint] });

    const reachEvaluator = new PermissionEvaluator({
        provider: new PermissionMemoryProvider(reachDefinitions),
        policyEngine: reachEngine,
    });

    const dataFor = (realmScope: `${RealmScope}`, realm?: string | null) => definePolicyData({
        [BuiltInPolicyType.IDENTITY]: {
            ...identityData,
            grants: ['not_held', 'held'].map((name) => ({ permission: { name }, realmScope })),
        },
        ...(typeof realm === 'undefined' ? {} : { [BuiltInPolicyType.REALM_MATCH]: realm }),
    });

    const passes = async (name: string, realmScope: `${RealmScope}`, realm?: string | null) => {
        try {
            await reachEvaluator.evaluate({ name, data: dataFor(realmScope, realm) });

            return true;
        } catch (e) {
            if (e instanceof PermissionError) {
                return false;
            }

            throw e;
        }
    };

    it.each(['not_held', 'out_of_reach'])('should permit %s at the pre-gate, as the full evaluation does for a foreign row', async (name) => {
        await expect(reachEvaluator.preEvaluate({ name, data: dataFor('own') }))
            .resolves.toBeUndefined();

        expect(await passes(name, 'own', foreignRealmId)).toBe(true);
        expect(await passes(name, 'own', identityData.realmId)).toBe(false);
    });

    it('should still deny an inverted binding check at the pre-gate when the grant reaches every realm', async () => {
        await expect(reachEvaluator.preEvaluate({ name: 'not_held', data: dataFor('any') }))
            .rejects.toBeInstanceOf(PermissionError);

        expect(await passes('not_held', 'any', foreignRealmId)).toBe(false);
    });

    it('should permit an inverted composite over an inverted `any` reach at the pre-gate', async () => {
        await expect(reachEvaluator.preEvaluate({ name: 'not_everywhere', data: dataFor('own') }))
            .resolves.toBeUndefined();

        expect(await passes('not_everywhere', 'own', foreignRealmId)).toBe(true);
        expect(await passes('not_everywhere', 'own', identityData.realmId)).toBe(true);
    });

    it('should keep permitting the plain binding check at the pre-gate', async () => {
        await expect(reachEvaluator.preEvaluate({ name: 'held', data: dataFor('own') }))
            .resolves.toBeUndefined();

        expect(await passes('held', 'own', identityData.realmId)).toBe(true);
        expect(await passes('held', 'own', foreignRealmId)).toBe(false);
    });

    it('should keep the neutral pass of a full evaluation without a resource realm', async () => {
        expect(await passes('held', 'own')).toBe(true);
        expect(await passes('not_held', 'own')).toBe(false);
    });
});
