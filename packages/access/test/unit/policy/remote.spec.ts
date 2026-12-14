/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { MemoryTransport, isClientErrorDueTimeout } from 'hapic';
import type { TransportRequest } from 'hapic';
import { describe, expect, it } from 'vitest';
import type { RemotePolicy, RemotePolicyTypeOptions } from '../../../src/index.ts';
import {
    BuiltInPolicyType,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyEngine,
    createPolicyTransitionCollector,
    createRemotePolicyType,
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

const URL = 'https://pdp.example/access/v1/evaluation';

const BINDING = { permission: { name: 'project_update', realmId: null } };

function setup(transport: MemoryTransport, extra: Partial<RemotePolicyTypeOptions> = {}) {
    const definition = createRemotePolicyType({
        authorization: { get: () => 'Bearer abc' },
        transport,
        ...extra,
    });

    const engine = new PolicyEngine({ ...PolicyDefaultEvaluators, [definition.type]: definition.evaluator });

    return { definition, engine };
}

function remote(options: Partial<RemotePolicy> = {}) : RemotePolicy {
    return {
        type: 'remote',
        url: URL,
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

describe('src/policy/remote', () => {
    it('should ask the decision point and follow its decision', async () => {
        const pdp = createPDP((body) => decision(body.resource.id === 'p1'));
        const { engine } = setup(pdp.transport);

        const policy : RemotePolicy = {
            type: 'remote',
            url: URL,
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
                onError: ({ error }) => {
                    errors.push(error);
                },
            },
        );

        const result = await engine.evaluate(remote({ timeout: 20 }), bag());

        expect(result.unevaluable).toBe(true);
        expect(isClientErrorDueTimeout(errors[0])).toBe(true);
    });

    it('should reuse a decision for an identical request within the cache ttl', async () => {
        let now = 1_000;
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport, { now: () => now });

        const policy = remote({ cacheTtl: 100 });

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
        const { engine } = setup(createPDP(() => decision(true)).transport, { now: () => now });

        const transitions = createPolicyTransitionCollector();

        await engine.evaluate(remote({ cacheTtl: 120_000 }), definePolicyEvaluationContext({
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
        const { engine } = setup(createPDP(() => decision(true)).transport, { now: () => now });

        const evaluate = async () => {
            const transitions = createPolicyTransitionCollector();

            await engine.evaluate(remote({ cacheTtl: 120_000 }), definePolicyEvaluationContext({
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
        const { engine } = setup(createPDP(() => decision(null, 500)).transport, { now: () => now });

        const transitions = createPolicyTransitionCollector();
        const result = await engine.evaluate(remote({ cacheTtl: 120_000 }), definePolicyEvaluationContext({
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
            url: URL,
            resource: null,
            properties: null,
        });

        expect(output.resource ?? undefined).toBeUndefined();
        expect(output.properties ?? undefined).toBeUndefined();
    });

    it('should ask through the client a factory builds, once per endpoint', async () => {
        const pdp = createPDP(() => decision(true));
        const contexts : string[] = [];
        const requests : unknown[] = [];
        const { engine } = setup(pdp.transport, {
            clientFactory: (policy) => {
                contexts.push(policy.url);

                return {
                    evaluate: async (request) => {
                        requests.push(request);

                        return { decision: false };
                    },
                };
            },
        });

        expect((await engine.evaluate(remote(), bag())).success).toBe(false);
        expect((await engine.evaluate(remote(), bag())).success).toBe(false);
        expect((await engine.evaluate(remote({ token: 'other' }), bag())).success).toBe(false);

        expect(contexts).toEqual([URL, URL]);
        expect(requests).toHaveLength(3);
        expect(pdp.calls).toHaveLength(0);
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
                invalidate: (policy) => {
                    invalidated.push(policy.url);
                    current = issued.shift();
                },
            },
        });

        const result = await engine.evaluate(remote(), bag());

        expect(result.success).toBe(true);
        expect(invalidated).toEqual([URL]);
        expect(pdp.calls).toHaveLength(2);
    });

    it('should not retry a rejected request without a way to renew the authorization', async () => {
        const pdp = createPDP(() => new Response(null, { status: 401 }));
        const { engine } = setup(pdp.transport);

        const result = await engine.evaluate(remote(), bag());

        expect(result.unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(1);
    });

    it('should send the token as a bearer token without a host authorization', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport, { authorization: undefined });

        await engine.evaluate(remote({ token: 'xyz' }), bag());
        await engine.evaluate(remote(), bag());

        expect(new Headers(pdp.calls[0].request.headers).get('authorization')).toEqual('Bearer xyz');
        expect(new Headers(pdp.calls[1].request.headers).get('authorization')).toBeNull();
    });

    it('should not evaluate a policy pointing at an origin that is not allowed', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.transport, { origins: ['https://pdp.example'] });

        expect((await engine.evaluate(remote(), bag())).success).toBe(true);
        expect((await engine.evaluate(remote({ url: 'https://other.example/access/v1/evaluation' }), bag())).unevaluable).toBe(true);
        expect((await engine.evaluate(remote({
            tokenUrl: 'https://other.example/token',
            clientId: 'c',
        }), bag())).unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(1);
    });

    it('should accept only an allowed origin when a policy is written', async () => {
        const { definition } = setup(createPDP(() => decision(true)).transport, { origins: ['https://pdp.example:443'] });

        await expect(definition.validator.run({ url: URL, properties: ['name'] })).resolves.toMatchObject({ url: URL });
        await expect(definition.validator.run({ url: 'https://other.example/x' })).rejects.toThrow();
        await expect(definition.validator.run({
            url: URL,
            tokenUrl: 'https://other.example/token',
            clientId: 'c',
        })).rejects.toThrow();
        await expect(definition.validator.run({ url: 'file:///etc/passwd' })).rejects.toThrow();
    });

    it('should accept any http(s) url without allowed origins', async () => {
        const { definition } = setup(createPDP(() => decision(true)).transport);

        await expect(definition.validator.run({ url: 'http://10.0.0.1:8181/v1' })).resolves.toMatchObject({ url: 'http://10.0.0.1:8181/v1' });
    });

    it('should accept the secrets on a write only and describe them as options', async () => {
        const { definition } = setup(createPDP(() => decision(true)).transport);
        const input = {
            url: URL,
            tokenUrl: 'https://idp.example/token',
            clientId: 'pdp',
            clientSecret: 's3cret',
        };

        await expect(definition.validator.run(input, { group: 'create' })).resolves.toMatchObject({ clientSecret: 's3cret' });
        await expect(definition.validator.run({ url: URL, token: 't' }, { group: 'update' })).resolves.toMatchObject({ token: 't' });

        const projected = await definition.validator.run({ ...input, token: undefined });

        expect(projected.clientSecret).toBeUndefined();
        expect(projected.clientId).toEqual('pdp');
        expect(definition.secrets).toEqual(['token', 'clientSecret']);
        expect(definition.descriptor.options).toMatchObject({ properties: { token: { type: 'string' }, clientSecret: { type: 'string' } } });
    });

    it('should refuse a token next to a token url, and a token url without a client', async () => {
        const { definition } = setup(createPDP(() => decision(true)).transport);

        await expect(definition.validator.run({
            url: URL,
            token: 't',
            tokenUrl: 'https://idp.example/token',
            clientId: 'c',
        }, { group: 'create' })).rejects.toThrow();
        await expect(definition.validator.run({ url: URL, tokenUrl: 'https://idp.example/token' })).rejects.toThrow();
    });
});
