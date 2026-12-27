/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ErrorCode } from '@authup/errors';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { IPermissionEvaluator, IdentityPolicyData, PermissionAttributesError } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PermissionEvaluator,
    PermissionMemoryProvider,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyEngine,
    createAuthorizationCheckEvaluator,
    createAuthorizationEvaluator,
    evaluateRecord,
    evaluateRecordOneOf,
    evaluateRecordUpdate,
    hasUnboundedReach,
    isPermissionAttributesError,
    isPermissionError,
    omitRecordAttributes,
    reachesRecord,
    reachesRecordOneOf,
} from '../../../src/index.ts';
import { typedPolicy } from '../../utils/policy.ts';

const realmA = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';
const realmB = 'c641912c-21e5-4cb4-84b6-169e2b2bb024';
const clientA = 'c641912c-21e5-4cb4-84b6-169e2b2bb025';

const identity : IdentityPolicyData = {
    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
    type: 'user',
    realmId: realmA,
    realmName: 'master',
    clientId: null,
};

function build(grants: {
    name: string,
    realm_scope: string,
    policies?: string[]
}[]) {
    return createAuthorizationEvaluator({
        catalog: {
            policies: {
                binding: { type: 'permissionBinding' },
                visible: { type: 'attributes', query: { visible: { $eq: true } } },
            },
            permissions: ['event_read', 'event_delete'].map((name) => ({
                name,
                realmId: null,
                clientId: null,
                decisionStrategy: null,
                policies: ['binding'],
            })),
        },
        grants: grants.map((grant) => ({
            realm_id: null,
            client_id: null,
            policies: [],
            ...grant,
        })),
        identity,
    });
}

describe('src/permission/record', () => {
    it.each([
        ['none', [false, false, false]],
        ['own', [true, false, false]],
        ['ownOrNull', [true, false, true]],
        ['any', [true, true, true]],
    ] as const)('applies realm_scope %s to own, foreign and global records', async (scope, expected) => {
        const evaluator = await build([{ name: 'event_read', realm_scope: scope }]);
        const results = await Promise.all([realmA, realmB, null]
            .map((realm) => reachesRecord(evaluator, { name: 'event_read', realm })));

        expect(results).toEqual(expected);
    });

    it('requires every realm of a multi-realm record', async () => {
        const ownOrNull = await build([{ name: 'event_read', realm_scope: 'ownOrNull' }]);

        expect(await reachesRecord(ownOrNull, { name: 'event_read', realm: [realmA, null] })).toBe(true);
        expect(await reachesRecord(ownOrNull, { name: 'event_read', realm: [realmA, realmB] })).toBe(false);
    });

    it('throws when the realm is undefined, never a neutral pass', async () => {
        const evaluator = await build([{ name: 'event_read', realm_scope: 'any' }]);

        await expect(reachesRecord(evaluator, {
            name: 'event_read',
            realm: undefined as unknown as null,
        })).rejects.toThrow('event_read');
    });

    it.each(['none', 'own', 'ownOrNull', 'any'] as const)(
        'opts a realm-less record out of realm matching with realm false (%s)',
        async (scope) => {
            const evaluator = await build([{ name: 'event_read', realm_scope: scope }]);

            expect(await reachesRecord(evaluator, { name: 'event_read', realm: false })).toBe(true);
            expect(await reachesRecordOneOf(evaluator, { name: ['event_read', 'event_delete'], realm: false })).toBe(true);
            await expect(evaluateRecord(evaluator, { name: 'event_read', realm: false })).resolves.toBeUndefined();
            await expect(evaluateRecordOneOf(evaluator, { name: 'event_read', realm: false })).resolves.toBeUndefined();
            await expect(evaluateRecordUpdate(evaluator, {
                name: 'event_read',
                current: { realm: false },
                next: { realm: false },
            })).resolves.toBeUndefined();
        },
    );

    it('evaluates the data alone with realm false', async () => {
        const evaluator = await build([{
            name: 'event_read',
            realm_scope: 'own',
            policies: ['visible'],
        }]);

        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: false,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } },
        })).toBe(true);
        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: false,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: false } },
        })).toBe(false);
        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: false, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: false } } },
            next: { realm: false, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } } },
        })).rejects.toSatisfy(isPermissionError);
    });

    it('denies a realm-less record without a grant', async () => {
        const evaluator = await build([{ name: 'event_delete', realm_scope: 'any' }]);

        expect(await reachesRecord(evaluator, { name: 'event_read', realm: false })).toBe(false);
    });

    it('throws when the data already carries realmMatch, also with realm false', async () => {
        const evaluator = await build([{ name: 'event_read', realm_scope: 'any' }]);

        await expect(evaluateRecord(evaluator, {
            name: 'event_read',
            realm: false,
            data: { [BuiltInPolicyType.REALM_MATCH]: realmB },
        })).rejects.toThrow('event_read');
    });

    it('throws when the data already carries realmMatch', async () => {
        const evaluator = await build([{ name: 'event_read', realm_scope: 'any' }]);

        await expect(evaluateRecord(evaluator, {
            name: 'event_read',
            realm: realmA,
            data: { [BuiltInPolicyType.REALM_MATCH]: realmB },
        })).rejects.toThrow('event_read');
        await expect(evaluateRecord(evaluator, {
            name: 'event_read',
            realm: realmA,
            data: new PolicyData({ [BuiltInPolicyType.REALM_MATCH]: undefined }),
        })).rejects.toThrow('event_read');
    });

    describe('client', () => {
        const ownerA = 'c641912c-21e5-4cb4-84b6-169e2b2bb031';
        const ownerB = 'c641912c-21e5-4cb4-84b6-169e2b2bb032';

        function recorder() {
            const calls: (PolicyData | undefined)[] = [];
            const evaluator = {
                evaluate: async (ctx: { data?: PolicyData }) => {
                    calls.push(ctx.data);
                },
            } as unknown as IPermissionEvaluator;

            return { calls, evaluator };
        }

        it('sets clientMatch from the owning client, null included, and leaves it absent without one', async () => {
            const { calls, evaluator } = recorder();

            await evaluateRecord(evaluator, {
                name: 'event_read',
                realm: realmA,
                client: ownerA,
            });
            await evaluateRecord(evaluator, {
                name: 'event_read',
                realm: realmA,
                client: null,
            });
            await evaluateRecord(evaluator, { name: 'event_read', realm: realmA });

            expect(calls[0]?.get(BuiltInPolicyType.CLIENT_MATCH)).toEqual(ownerA);
            expect(calls[1]?.has(BuiltInPolicyType.CLIENT_MATCH)).toBe(true);
            expect(calls[1]?.get(BuiltInPolicyType.CLIENT_MATCH)).toBeNull();
            expect(calls[2]?.has(BuiltInPolicyType.CLIENT_MATCH)).toBe(false);
        });

        it('throws when the data already carries clientMatch', async () => {
            const { evaluator } = recorder();

            await expect(evaluateRecord(evaluator, {
                name: 'event_read',
                realm: realmA,
                client: ownerA,
                data: { [BuiltInPolicyType.CLIENT_MATCH]: ownerB },
            })).rejects.toThrow('must not carry clientMatch');
        });

        it('applies each update target its own client', async () => {
            const { calls, evaluator } = recorder();

            await evaluateRecordUpdate(evaluator, {
                name: 'event_read',
                current: { realm: realmA, client: ownerA },
                next: { realm: realmA, client: ownerB },
            });

            expect(calls.map((d) => d?.get(BuiltInPolicyType.CLIENT_MATCH))).toEqual([ownerA, ownerB]);
        });
    });

    it('never mutates the caller data', async () => {
        const evaluator = await build([{ name: 'event_read', realm_scope: 'own' }]);
        const data = new PolicyData({ custom: true });

        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmA,
            data,
        })).toBe(true);
        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmB,
            data,
        })).toBe(false);
        expect(data.has(BuiltInPolicyType.REALM_MATCH)).toBe(false);
        expect(data.has(BuiltInPolicyType.ATTRIBUTES)).toBe(false);

        const input = { custom: true };

        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmA,
            data: input,
        })).toBe(true);
        expect(input).toEqual({ custom: true });
    });

    it('applies attribute policies on the grant', async () => {
        const evaluator = await build([{
            name: 'event_read',
            realm_scope: 'any',
            policies: ['visible'],
        }]);

        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmB,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } },
        })).toBe(true);
        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmB,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: false } },
        })).toBe(false);
    });

    it('leaves an attribute policy pending without attributes, never synthesizing a row', async () => {
        // The catalog evaluator refuses evaluation options, so this runs on a bare one.
        const evaluator = new PermissionEvaluator({
            provider: new PermissionMemoryProvider([{
                permission: { name: 'event_read' },
                policies: [typedPolicy(BuiltInPolicyType.ATTRIBUTES, { query: { visible: { $ne: true } } })],
            }]),
            policyEngine: new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] }),
        });

        expect(await reachesRecord(evaluator, { name: 'event_read', realm: realmB })).toBe(false);
        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmB,
            data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: false } },
        })).toBe(true);
        expect(await reachesRecord(evaluator, {
            name: 'event_read',
            realm: realmB,
            options: { pendingPolicies: 'permit' },
        })).toBe(true);
    });

    it('evaluates an array as all-of, and as any-of in the OneOf form', async () => {
        const evaluator = await build([
            { name: 'event_read', realm_scope: 'own' },
            { name: 'event_delete', realm_scope: 'any' },
        ]);
        const names = ['event_read', 'event_delete'];

        await expect(evaluateRecordOneOf(evaluator, { name: names, realm: realmB })).resolves.toBeUndefined();
        await expect(evaluateRecord(evaluator, { name: names, realm: realmB })).rejects.toSatisfy(isPermissionError);
        expect(await reachesRecordOneOf(evaluator, { name: names, realm: realmB })).toBe(true);
        expect(await reachesRecord(evaluator, { name: names, realm: realmB })).toBe(false);
        expect(await reachesRecord(evaluator, { name: names, realm: realmA })).toBe(true);
    });

    it('refuses an update moving a record into or out of reach', async () => {
        const evaluator = await build([{ name: 'event_read', realm_scope: 'own' }]);

        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: realmA },
            next: { realm: realmA },
        })).resolves.toBeUndefined();
        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: realmB },
            next: { realm: realmA },
        })).rejects.toSatisfy(isPermissionError);
        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: realmA },
            next: { realm: realmB },
        })).rejects.toSatisfy(isPermissionError);
    });

    it('refuses an update whose attributes move a record into or out of reach', async () => {
        const evaluator = await build([{
            name: 'event_read',
            realm_scope: 'any',
            policies: ['visible'],
        }]);

        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: realmB, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } } },
            next: { realm: realmB, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } } },
        })).resolves.toBeUndefined();
        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: realmB, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: false } } },
            next: { realm: realmB, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } } },
        })).rejects.toSatisfy(isPermissionError);
        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: { realm: realmB, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: true } } },
            next: { realm: realmB, data: { [BuiltInPolicyType.ATTRIBUTES]: { visible: false } } },
        })).rejects.toSatisfy(isPermissionError);
    });

    it('never lets an update target override the permission name', async () => {
        const evaluator = await build([
            { name: 'event_read', realm_scope: 'own' },
            { name: 'event_delete', realm_scope: 'any' },
        ]);
        const row = { realm: realmB, name: 'event_delete' };

        await expect(evaluateRecordUpdate(evaluator, {
            name: 'event_read',
            current: row,
            next: row,
        })).rejects.toSatisfy(isPermissionError);
    });

    it('throws for policy data that is not a PolicyData instance of this package', async () => {
        const evaluator = await build([{ name: 'event_read', realm_scope: 'any' }]);
        const foreign = {
            has: () => false,
            get: () => undefined,
            clone: () => foreign,
        };

        await expect(evaluateRecord(evaluator, {
            name: 'event_read',
            realm: realmA,
            data: foreign,
        })).rejects.toThrow('event_read');
    });

    it('reports unbounded reach only for an unrestricted any grant', async () => {
        expect(await hasUnboundedReach(await build([{ name: 'event_read', realm_scope: 'any' }]), 'event_read')).toBe(true);
        expect(await hasUnboundedReach(await build([{ name: 'event_read', realm_scope: 'ownOrNull' }]), 'event_read')).toBe(false);
        expect(await hasUnboundedReach(await build([{ name: 'event_read', realm_scope: 'own' }]), 'event_read')).toBe(false);
        expect(await hasUnboundedReach(
            await build([{
                name: 'event_read',
                realm_scope: 'any',
                policies: ['visible'],
            }]),
            'event_read',
        )).toBe(false);
        expect(await hasUnboundedReach(await build([]), 'event_read')).toBe(false);
        expect(await hasUnboundedReach(
            await build([{ name: 'event_delete', realm_scope: 'any' }]),
            ['event_read', 'event_delete'],
        )).toBe(true);
    });

    it('reports unbounded reach of an owned definition only when its owner is named', async () => {
        const evaluator = await createAuthorizationEvaluator({
            catalog: {
                policies: { binding: { type: 'permissionBinding' } },
                permissions: [{
                    name: 'event_read',
                    realmId: realmA,
                    clientId: null,
                    decisionStrategy: null,
                    policies: ['binding'],
                }],
            },
            grants: [{
                name: 'event_read',
                realm_id: realmA,
                client_id: null,
                realm_scope: 'any',
                policies: [],
            }],
            identity,
        });

        expect(await hasUnboundedReach(evaluator, 'event_read', { realmId: realmA })).toBe(true);
        expect(await hasUnboundedReach(evaluator, 'event_read')).toBe(false);
    });

    it('reaches an owned definition only when the owner is named', async () => {
        const evaluator = await createAuthorizationCheckEvaluator({
            permissions: [
                {
                    name: 'report_export',
                    realmId: realmA,
                    clientId: clientA,
                    targetRealms: [realmA],
                },
            ],
            identity,
        });

        expect(await reachesRecord(evaluator, {
            name: 'report_export',
            realmId: realmA,
            clientId: clientA,
            realm: realmA,
        })).toBe(true);
        await expect(evaluateRecordOneOf(evaluator, {
            name: ['report_export'],
            realmId: realmA,
            clientId: clientA,
            realm: realmA,
        })).resolves.toBeUndefined();
        await expect(evaluateRecordUpdate(evaluator, {
            name: 'report_export',
            realmId: realmA,
            clientId: clientA,
            current: { realm: realmA },
            next: { realm: realmA },
        })).resolves.toBeUndefined();

        expect(await reachesRecord(evaluator, { name: 'report_export', realm: realmA })).toBe(false);
        expect(await reachesRecord(evaluator, {
            name: 'report_export',
            realmId: realmA,
            realm: realmA,
        })).toBe(false);
        expect(await reachesRecord(evaluator, {
            name: 'report_export',
            realmId: realmA,
            clientId: clientA,
            realm: realmB,
        })).toBe(false);
    });

    it('propagates anything that is not a permission error', async () => {
        const failing = {
            compile: async () => {
                throw new Error('catalog down');
            },
            evaluate: async () => {
                throw new Error('catalog down');
            },
            evaluateOneOf: async () => {
                throw new Error('catalog down');
            },
        } as unknown as IPermissionEvaluator;

        await expect(reachesRecord(failing, { name: 'event_read', realm: realmA })).rejects.toThrow('catalog down');
        await expect(reachesRecordOneOf(failing, { name: 'event_read', realm: realmA })).rejects.toThrow('catalog down');
        await expect(hasUnboundedReach(failing, 'event_read')).rejects.toThrow('catalog down');
    });
});

describe('a record whose attributes are withheld', () => {
    const realm = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';

    const create = (...policies: Record<string, any>[]) => new PermissionEvaluator({
        provider: new PermissionMemoryProvider([{
            permission: { name: 'user_read' },
            policies: policies.map((policy) => typedPolicy(policy.type, policy)),
        }]),
        policyEngine: new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] }),
    });

    const withheld = {
        type: BuiltInPolicyType.ATTRIBUTE_NAMES,
        invert: true,
        names: ['lastName', 'attributes.salary'],
    };

    const record = () => ({
        id: 'u1',
        name: 'ada',
        lastName: 'Lovelace',
        attributes: { salary: 1, color: 'red' },
    });

    it('names the withheld attributes of a record the actor reaches', async () => {
        const error = await evaluateRecordOneOf(create(withheld), {
            name: ['user_read'],
            realm,
            data: { [BuiltInPolicyType.ATTRIBUTES]: record() },
        }).catch((e) => e);

        expect(isPermissionAttributesError(error)).toBe(true);
        expect(error.names).toEqual(['lastName', 'attributes.salary']);
        // still a refusal for a caller that does not ask
        expect(isPermissionError(error)).toBe(true);
        expect(error.code).toEqual(ErrorCode.PERMISSION_EVALUATION_FAILED);
    });

    it('names them under an inverted composite too, where another name passes', async () => {
        const error = await evaluateRecord(create({
            type: BuiltInPolicyType.COMPOSITE,
            invert: true,
            children: [{ type: BuiltInPolicyType.ATTRIBUTE_NAMES, names: ['lastName'] }],
        }), {
            name: 'user_read',
            realm,
            data: { [BuiltInPolicyType.ATTRIBUTES]: record() },
        }).catch((e) => e);

        expect(isPermissionAttributesError(error)).toBe(true);
        expect(error.names).toEqual(['lastName']);
    });

    const allowlist = (name: string) => ({ type: BuiltInPolicyType.ATTRIBUTE_NAMES, names: [name] });

    it.each([
        ['an affirmative composite', { decisionStrategy: 'affirmative' }],
        ['an inverted composite', { decisionStrategy: 'unanimous', invert: true }],
    ])('passes names a different child of %s allows each', async (_label, options) => {
        const evaluator = create({
            type: BuiltInPolicyType.COMPOSITE,
            children: [allowlist('id'), allowlist('name')],
            ...options,
        });

        const evaluate = (names: unknown[]) => evaluateRecord(evaluator, {
            name: 'user_read',
            realm,
            data: { [BuiltInPolicyType.ATTRIBUTE_NAMES]: names },
        });

        await expect(evaluate(['id'])).resolves.toBeUndefined();
        await expect(evaluate(['name'])).resolves.toBeUndefined();
        await expect(evaluate(['id', 'name'])).resolves.toBeUndefined();

        const target = { realm, data: { [BuiltInPolicyType.ATTRIBUTES]: { id: 'u1', name: 'ada' } } };

        await expect(evaluateRecordUpdate(evaluator, {
            name: 'user_read',
            current: target,
            next: target,
        })).resolves.toBeUndefined();
    });

    it('still names what neither child allows, and refuses a malformed name', async () => {
        const evaluator = create({
            type: BuiltInPolicyType.COMPOSITE,
            decisionStrategy: 'affirmative',
            children: [allowlist('id'), allowlist('name')],
        });

        const evaluate = (names: unknown[]) => evaluateRecord(evaluator, {
            name: 'user_read',
            realm,
            data: { [BuiltInPolicyType.ATTRIBUTE_NAMES]: names },
        }).catch((e) => e);

        expect((await evaluate(['id', 'name', 'lastName'])).names).toEqual(['lastName']);
        expect(isPermissionError(await evaluate(['id', 'name', 1]))).toBe(true);
    });

    it('judges the names given in place of the keys of the record', async () => {
        const error = await evaluateRecord(create(withheld), {
            name: 'user_read',
            realm,
            data: {
                [BuiltInPolicyType.ATTRIBUTES]: record(),
                [BuiltInPolicyType.ATTRIBUTE_NAMES]: ['id', 'lastName'],
            },
        }).catch((e) => e);

        expect(isPermissionAttributesError(error)).toBe(true);
        expect(error.names).toEqual(['lastName']);
    });

    it('refuses a record the actor does not reach as before', async () => {
        const evaluator = create({
            type: BuiltInPolicyType.COMPOSITE,
            decisionStrategy: 'unanimous',
            children: [withheld, { type: BuiltInPolicyType.ATTRIBUTES, query: { name: 'grace' } }],
        });

        const error = await evaluateRecordOneOf(evaluator, {
            name: ['user_read'],
            realm,
            data: { [BuiltInPolicyType.ATTRIBUTES]: record() },
        }).catch((e) => e);

        expect(isPermissionError(error)).toBe(true);
        expect(isPermissionAttributesError(error)).toBe(false);
    });

    it('answers a predicate with one evaluation', async () => {
        const evaluator = create(withheld);
        const evaluate = vi.spyOn(evaluator, 'evaluate');

        expect(await reachesRecordOneOf(evaluator, {
            name: ['user_read'],
            realm,
            data: { [BuiltInPolicyType.ATTRIBUTES]: record() },
        })).toBe(false);
        expect(evaluate).toHaveBeenCalledTimes(1);
    });

    it('answers a copy of the record without the withheld attributes', async () => {
        const entity = record();

        let output = entity;

        try {
            await evaluateRecordOneOf(create(withheld), {
                name: ['user_read'],
                realm,
                data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
            });
        } catch (e) {
            output = omitRecordAttributes(entity, (e as PermissionAttributesError).names);
        }

        expect(output).toEqual({
            id: 'u1',
            name: 'ada',
            attributes: { color: 'red' },
        });
        // a repository may hand out the object it caches
        expect(entity).toEqual(record());
    });

    it('removes a withheld attribute whose own name holds a dot', () => {
        // flattened, both read `attributes.profile.private.note`
        const entity = { id: 'u1', attributes: { profile: { 'private.note': 'x', public: 'y' } } };

        expect(omitRecordAttributes(entity, ['attributes.profile.private.note']))
            .toEqual({ id: 'u1', attributes: { profile: { public: 'y' } } });
    });

    it('keeps the class of a record', () => {
        class Entity {
            id = 'u1';

            lastName = 'Lovelace';
        }

        const output = omitRecordAttributes(new Entity(), ['lastName']);

        expect(output).toBeInstanceOf(Entity);
        expect(output).toEqual({ id: 'u1' });
    });
});
