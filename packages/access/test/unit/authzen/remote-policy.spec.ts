/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { MemoryTransport, isClientErrorDueTimeout } from 'hapic';
import type { TransportRequest } from 'hapic';
import { describe, expect, it } from 'vitest';
import type { RemotePolicyOptions, RemotePolicyValue } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyEngine,
    createPolicyTransitionCollector,
    createRemotePolicy,
    definePolicyEvaluationContext,
} from '../../../src/index.ts';

type Call = {
    request: TransportRequest,
    body: Record<string, any>
};

function createPDP(answer: (body: Record<string, any>, request: TransportRequest) => Response | Promise<Response>) {
    const calls : Call[] = [];

    const transport = new MemoryTransport({
        fetch: async (request) => {
            const body = JSON.parse(request.body as string);

            calls.push({ request, body });

            return answer(body, request);
        },
    });

    return { calls, transport };
}

function decision(value: unknown, status = 200) {
    return new Response(JSON.stringify({ decision: value }), { status, headers: { 'content-type': 'application/json' } });
}

const IDENTITY = {
    type: 'user',
    id: 'u1',
    realmId: 'r1',
    clientId: null,
    grants: [{ permission: { name: 'secret_grant' } }],
};

const BINDING = { permission: { name: 'project_update', realmId: null } };

function setup(transport: MemoryTransport, extra: Partial<RemotePolicyOptions> = {}) {
    const definition = createRemotePolicy({
        endpoints: {
            pdp: {
                url: 'https://pdp.example/access/v1/evaluation',
                ...extra.endpoints?.pdp,
            },
        },
        authorization: { get: () => 'Bearer abc' },
        transport,
        ...extra,
    });

    const decisionPoint = new LocalPolicyDecisionPoint({ ...PolicyDefaultEvaluators, [definition.type]: definition.evaluator });
    const engine = new PolicyEngine({ decisionPoints: [decisionPoint] });

    return { definition, engine };
}

function remote(options: Partial<RemotePolicyValue> = {}) : RemotePolicyValue {
    return {
        type: 'remote',
        endpoint: 'pdp',
        ...options,
    };
}

function bag(data: Record<string, unknown> = {}) {
    return definePolicyEvaluationContext({
        data: new PolicyData({
            [BuiltInPolicyType.IDENTITY]: IDENTITY,
            [BuiltInPolicyType.PERMISSION_BINDING]: BINDING,
            ...data,
        }),
    });
}

describe('authzen/remote-policy', () => {
    it('should ask the decision point and follow its decision', async () => {
        const pdp = createPDP((body) => decision(body.resource.id === 'p1'));
        const { engine } = setup(pdp.transport);

        const policy : RemotePolicyValue = {
            type: 'remote',
            endpoint: 'pdp',
            resource: 'project',
            properties: ['name'],
        };

        const granted = await engine.evaluate(policy, bag({
            [BuiltInPolicyType.ATTRIBUTES]: {
                id: 'p1',
                name: 'alpha',
                password: 'x',
            },
            ip: '10.0.0.1',
        }));
        const denied = await engine.evaluate(policy, bag({ [BuiltInPolicyType.ATTRIBUTES]: { id: 'p2' } }));

        expect(granted.success).toBe(true);
        expect(denied.success).toBe(false);
        expect(denied.unevaluable).toBeFalsy();

        expect(pdp.calls[0].request.url).toEqual('https://pdp.example/access/v1/evaluation');
        expect(new Headers(pdp.calls[0].request.headers).get('authorization')).toEqual('Bearer abc');
        expect(pdp.calls[0].request.redirect).toEqual('error');
        expect(pdp.calls[0].body).toEqual({
            subject: {
                type: 'user',
                id: 'u1',
                properties: { realmId: 'r1', clientId: null },
            },
            action: { name: 'project_update' },
            resource: {
                type: 'project',
                id: 'p1',
                properties: { name: 'alpha' },
            },
            context: { ip: '10.0.0.1' },
        });
    });

    it('should apply invert to the decision', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport);

        const result = await engine.evaluate(remote({ invert: true }), bag());

        expect(result.success).toBe(false);
        expect(result.unevaluable).toBeFalsy();
    });

    it('should pend without the record its resource needs, without asking', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport);

        const result = await engine.evaluate(remote({ resource: 'project' }), bag());

        expect(result.pending).toBe(true);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should pend without a data key the policy requires', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport);

        const result = await engine.evaluate(remote({ requires: ['ip'] }), bag());

        expect(result.pending).toBe(true);
        expect(pdp.calls).toHaveLength(0);
    });

    it.each([
        ['a server error', () => decision(true, 500)],
        ['an answer without a decision', () => new Response('{}', { status: 200 })],
        ['a transport error', () => {
            throw new TypeError('fetch failed');
        }],
    ])('should deny as not evaluable on %s and report it', async (_, answer) => {
        const errors : unknown[] = [];
        const pdp = createPDP(answer as () => Response);
        const { engine } = setup(pdp.transport, {
            onError: ({ error }) => {
                errors.push(error);
            },
        });

        const result = await engine.evaluate(remote({ invert: true }), bag());

        expect(result.success).toBe(false);
        expect(result.unevaluable).toBe(true);
        expect(errors).toHaveLength(1);
    });

    it('should deny as not evaluable when the decision point does not answer in time', async () => {
        const errors : unknown[] = [];
        const pdp = createPDP(() => new Promise<Response>(() => {}));
        const { engine } = setup(
            pdp.transport,
            {
                endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', timeout: 20 } },
                onError: ({ error }) => {
                    errors.push(error);
                },
            },
        );

        const result = await engine.evaluate(remote(), bag());

        expect(result.unevaluable).toBe(true);
        expect(isClientErrorDueTimeout(errors[0])).toBe(true);
    });

    it('should wait out an unanswering decision point once per subject, then ask again', async () => {
        let now = 1_000;
        let down = true;
        const pdp = createPDP(() => (down ? new Promise<Response>(() => {}) : decision(true)));
        const { engine } = setup(pdp.transport, {
            endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', timeout: 20 } },
            now: () => now,
        });

        const row = (id: string, identity: Record<string, unknown> = IDENTITY) => bag({
            [BuiltInPolicyType.IDENTITY]: identity,
            [BuiltInPolicyType.ATTRIBUTES]: { id },
        });

        expect((await engine.evaluate(remote(), row('p1'))).unevaluable).toBe(true);
        expect((await engine.evaluate(remote(), row('p2'))).unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(1);

        down = false;

        // another subject is not held up by the first one's failure
        expect((await engine.evaluate(remote(), row('p1', { ...IDENTITY, id: 'u2' }))).success).toBe(true);

        now += 5_001;
        expect((await engine.evaluate(remote(), row('p2'))).success).toBe(true);
    });

    it('should keep asking after the decision point refused one request', async () => {
        const pdp = createPDP((body) => (body.resource.id === 'p1' ? new Response(null, { status: 400 }) : decision(true)));
        const { engine } = setup(pdp.transport);

        const refused = await engine.evaluate(remote(), bag({ [BuiltInPolicyType.ATTRIBUTES]: { id: 'p1' } }));
        const granted = await engine.evaluate(remote(), bag({ [BuiltInPolicyType.ATTRIBUTES]: { id: 'p2' } }));

        expect(refused.unevaluable).toBe(true);
        expect(granted.success).toBe(true);
    });

    it.each(['password', 'email'])('should never send the withheld field %s', async (name) => {
        const pdp = createPDP(() => decision(true));
        const { definition, engine } = setup(pdp.transport, { withheldProperties: ['email'] });

        await expect(definition.validator.run({ endpoint: 'pdp', properties: ['name', name] })).rejects.toThrow();

        // a policy stored before the field was withheld
        const result = await engine.evaluate(
            remote({ properties: ['name', name], invert: true }),
            bag({
                [BuiltInPolicyType.ATTRIBUTES]: {
                    id: 'p1',
                    name: 'a',
                    [name]: 'x',
                },
            }),
        );

        expect(result.success).toBe(false);
        expect(result.unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should reuse a decision for an identical request within the cache ttl', async () => {
        let now = 1_000;
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport, {
            endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', cacheTtl: 100 } },
            now: () => now,
        });

        const policy = remote();

        await engine.evaluate(policy, bag());
        await engine.evaluate(policy, bag());
        expect(pdp.calls).toHaveLength(1);

        await engine.evaluate(policy, bag({ ip: '10.0.0.2' }));
        expect(pdp.calls).toHaveLength(2);

        now += 101;
        await engine.evaluate(policy, bag());
        expect(pdp.calls).toHaveLength(3);
    });

    it('should require the record when the policy lists record properties', () => {
        const { definition } = setup(createPDP(() => decision(true)).transport);

        expect(definition.evaluator.requires?.(remote({ properties: ['name'] }))).toContain(BuiltInPolicyType.ATTRIBUTES);
        expect(definition.evaluator.requires?.(remote())).not.toContain(BuiltInPolicyType.ATTRIBUTES);
    });

    it('should report when an answer built from the decision stops being current', async () => {
        const now = 1_000;
        const { engine } = setup(createPDP(() => decision(true)).transport, {
            endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', cacheTtl: 120_000 } },
            now: () => now,
        });

        const transitions = createPolicyTransitionCollector();

        await engine.evaluate(remote(), definePolicyEvaluationContext({
            data: new PolicyData({
                [BuiltInPolicyType.IDENTITY]: IDENTITY,
                [BuiltInPolicyType.PERMISSION_BINDING]: BINDING,
            }),
            transitions,
        }));

        expect(transitions.next?.getTime()).toEqual(now + 120_000);
    });

    it('should report the remaining lifetime of a cached decision', async () => {
        let now = 1_000;
        const { engine } = setup(createPDP(() => decision(true)).transport, {
            endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', cacheTtl: 120_000 } },
            now: () => now,
        });

        const evaluate = async () => {
            const transitions = createPolicyTransitionCollector();

            await engine.evaluate(remote(), definePolicyEvaluationContext({
                data: new PolicyData({
                    [BuiltInPolicyType.IDENTITY]: IDENTITY,
                    [BuiltInPolicyType.PERMISSION_BINDING]: BINDING,
                }),
                transitions,
            }));

            return transitions.next?.getTime();
        };

        expect(await evaluate()).toEqual(121_000);

        now = 31_000;
        expect(await evaluate()).toEqual(121_000);

        now = 101_000;
        expect(await evaluate()).toEqual(121_000);
    });

    it('should report a short retry deadline when no decision was obtained', async () => {
        const now = 1_000;
        const { engine } = setup(createPDP(() => decision(null, 500)).transport, {
            endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', cacheTtl: 3_600_000 } },
            now: () => now,
        });

        const transitions = createPolicyTransitionCollector();
        const result = await engine.evaluate(remote(), definePolicyEvaluationContext({
            data: new PolicyData({
                [BuiltInPolicyType.IDENTITY]: IDENTITY,
                [BuiltInPolicyType.PERMISSION_BINDING]: BINDING,
            }),
            transitions,
        }));

        expect(result.unevaluable).toBe(true);
        expect(transitions.next?.getTime()).toEqual(now + 60_000);
    });

    it('should describe its options as plain form fields and read a cleared option as absent', async () => {
        const { definition } = setup(createPDP(() => decision(true)).transport);

        expect(definition.descriptor.options).toMatchObject({
            properties: {
                resource: { type: 'string' },
                properties: { type: 'array', items: { type: 'string' } },
                requires: { type: 'array', items: { type: 'string' } },
            },
        });

        const output = await definition.validator.run({
            endpoint: 'pdp',
            resource: null,
            properties: null,
        });

        expect(output.resource ?? undefined).toBeUndefined();
        expect(output.properties ?? undefined).toBeUndefined();
    });

    it('should not evaluate a request that cannot be serialized', async () => {
        const errors : unknown[] = [];
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport, {
            onError: ({ error }) => {
                errors.push(error);
            },
        });

        const cyclic : Record<string, unknown> = {};

        cyclic.self = cyclic;

        const result = await engine.evaluate(remote(), bag({ size: cyclic }));

        expect(result.unevaluable).toBe(true);
        expect(errors).toHaveLength(1);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should renew a rejected authorization once and ask again', async () => {
        const issued = ['Bearer stale', 'Bearer fresh'];
        const invalidated : string[] = [];
        let current = issued.shift();

        const pdp = createPDP((_body, request) => (new Headers(request.headers).get('authorization') === 'Bearer fresh' ?
            decision(true) :
            new Response(null, { status: 401 })));

        const { engine } = setup(pdp.transport, {
            authorization: {
                get: () => current,
                invalidate: (name) => {
                    invalidated.push(name);
                    current = issued.shift();
                },
            },
        });

        const result = await engine.evaluate(remote(), bag());

        expect(result.success).toBe(true);
        expect(invalidated).toEqual(['pdp']);
        expect(pdp.calls).toHaveLength(2);
    });

    it('should not retry a rejected request without a way to renew the authorization', async () => {
        const pdp = createPDP(() => new Response(null, { status: 401 }));
        const { engine } = setup(pdp.transport);

        const result = await engine.evaluate(remote(), bag());

        expect(result.unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(1);
    });

    it('should not evaluate a policy naming an endpoint that is not configured', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport);

        const result = await engine.evaluate(remote({ endpoint: 'other' }), bag());

        expect(result.unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should accept only a configured endpoint when a policy is written', async () => {
        const { definition } = setup(createPDP(() => decision(true)).transport);

        await expect(definition.validator.run({ endpoint: 'pdp', properties: ['name'] })).resolves.toMatchObject({ endpoint: 'pdp' });
        await expect(definition.validator.run({ endpoint: 'other' })).rejects.toThrow();
        expect(definition.descriptor.options).toMatchObject({ properties: { endpoint: { enum: ['pdp'] } } });
    });
});
