/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { RemotePolicy, RemotePolicyClientContext, RemotePolicyTypeOptions } from '../../../src/index.ts';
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
    url: string,
    init: RequestInit,
    body: Record<string, any>
};

function createPDP(answer: (body: Record<string, any>) => Response | Promise<Response>) {
    const calls : Call[] = [];

    const fetch = (async (url: string, init: RequestInit) => {
        const body = JSON.parse(init.body as string);

        calls.push({
            url,
            init,
            body,
        });

        return answer(body);
    }) as unknown as typeof globalThis.fetch;

    return { calls, fetch };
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

function setup(fetch: typeof globalThis.fetch, extra: Partial<RemotePolicyTypeOptions> = {}) {
    const definition = createRemotePolicyType({
        endpoints: {
            pdp: {
                url: 'https://pdp.example/access/v1/evaluation',
                ...extra.endpoints?.pdp,
            },
        },
        authorization: { get: () => 'Bearer abc' },
        fetch,
        ...extra,
    });

    const engine = new PolicyEngine({ ...PolicyDefaultEvaluators, [definition.type]: definition.evaluator });

    return { definition, engine };
}

function remote(options: Partial<RemotePolicy> = {}) : RemotePolicy {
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

describe('src/policy/remote', () => {
    it('should ask the decision point and follow its decision', async () => {
        const pdp = createPDP((body) => decision(body.resource.id === 'p1'));
        const { engine } = setup(pdp.fetch);

        const policy : RemotePolicy = {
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

        expect(pdp.calls[0].url).toEqual('https://pdp.example/access/v1/evaluation');
        expect((pdp.calls[0].init.headers as Record<string, string>).authorization).toEqual('Bearer abc');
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
        const { engine } = setup(pdp.fetch);

        const result = await engine.evaluate(remote({ invert: true }), bag());

        expect(result.success).toBe(false);
        expect(result.unevaluable).toBeFalsy();
    });

    it('should pend without the record its resource needs, without asking', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.fetch);

        const result = await engine.evaluate(remote({ resource: 'project' }), bag());

        expect(result.pending).toBe(true);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should pend without a data key the policy requires', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.fetch);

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
        const { engine } = setup(pdp.fetch, {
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
            ((url: string, init: RequestInit) => {
                const pending = pdp.fetch(url, init);

                return Promise.race([
                    pending,
                    new Promise<Response>((_, reject) => {
                        init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
                    }),
                ]);
            }) as unknown as typeof globalThis.fetch,
            {
                endpoints: { pdp: { url: 'https://pdp.example/access/v1/evaluation', timeout: 20 } },
                onError: ({ error }) => {
                    errors.push(error);
                },
            },
        );

        const result = await engine.evaluate(remote(), bag());

        expect(result.unevaluable).toBe(true);
        expect((errors[0] as Error).name).toEqual('TimeoutError');
    });

    it('should reuse a decision for an identical request within the cache ttl', async () => {
        let now = 1_000;
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.fetch, {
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
        const { definition } = setup(createPDP(() => decision(true)).fetch);

        expect(definition.evaluator.requires?.(remote({ properties: ['name'] }))).toContain(BuiltInPolicyType.ATTRIBUTES);
        expect(definition.evaluator.requires?.(remote())).not.toContain(BuiltInPolicyType.ATTRIBUTES);
    });

    it('should report when an answer built from the decision stops being current', async () => {
        const now = 1_000;
        const { engine } = setup(createPDP(() => decision(true)).fetch, {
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
        const { engine } = setup(createPDP(() => decision(true)).fetch, {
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
        const { engine } = setup(createPDP(() => decision(null, 500)).fetch, {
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
        const { definition } = setup(createPDP(() => decision(true)).fetch);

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

    it('should ask through the client a factory builds, once per endpoint', async () => {
        const pdp = createPDP(() => decision(true));
        const contexts : RemotePolicyClientContext[] = [];
        const requests : unknown[] = [];
        const { engine } = setup(pdp.fetch, {
            clientFactory: (context) => {
                contexts.push(context);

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

        expect(contexts).toEqual([{ endpoint: 'pdp', url: 'https://pdp.example/access/v1/evaluation' }]);
        expect(requests).toHaveLength(2);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should not evaluate a request that cannot be serialized', async () => {
        const errors : unknown[] = [];
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.fetch, {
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

        const pdp = createPDP((_body) => decision(true));
        const fetch = (async (url: string, init: RequestInit) => {
            const header = (init.headers as Record<string, string>).authorization;
            const response = await pdp.fetch(url, init);

            return header === 'Bearer fresh' ? response : new Response(null, { status: 401 });
        }) as unknown as typeof globalThis.fetch;

        const { engine } = setup(fetch, {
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
        const { engine } = setup(pdp.fetch);

        const result = await engine.evaluate(remote(), bag());

        expect(result.unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(1);
    });

    it('should not evaluate a policy naming an endpoint that is not configured', async () => {
        const pdp = createPDP(() => decision(true));
        const { engine } = setup(pdp.fetch);

        const result = await engine.evaluate(remote({ endpoint: 'other' }), bag());

        expect(result.unevaluable).toBe(true);
        expect(pdp.calls).toHaveLength(0);
    });

    it('should accept only a configured endpoint when a policy is written', async () => {
        const { definition } = setup(createPDP(() => decision(true)).fetch);

        await expect(definition.validator.run({ endpoint: 'pdp', properties: ['name'] })).resolves.toMatchObject({ endpoint: 'pdp' });
        await expect(definition.validator.run({ endpoint: 'other' })).rejects.toThrow();
        expect(definition.descriptor.options).toMatchObject({ properties: { endpoint: { enum: ['pdp'] } } });
    });
});
