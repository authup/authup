/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type {
    AuthZENDecision,
    AuthZENEvaluationRequest,
    AuthZENEvaluationsRequest,
    AuthorizationEvaluatorFallback,
    IAuthZENClient,
    IPermissionEvaluator,
    IdentityPolicyData,
} from '../../../src/index.ts';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    BuiltInPolicyType,
    PolicyData,
    buildAuthorizationSnapshot,
    createAuthorizationEvaluator,
    createAuthorizationSnapshotEvaluator,
    createPolicyTransitionCollector,
    isPermissionError,
} from '../../../src/index.ts';

const realmA = 'c641912c-21e5-4cb4-84b6-169e2b2bb023';
const clientA = 'c641912c-21e5-4cb4-84b6-169e2b2bb025';

const identity : IdentityPolicyData = {
    id: '245e3c5d-5747-4fbd-8554-c33d34780c58',
    type: 'user',
    realmId: realmA,
    realmName: 'master',
    clientId: null,
};

class FakeClient implements IAuthZENClient {
    calls : AuthZENEvaluationRequest[] = [];

    batches : AuthZENEvaluationsRequest[] = [];

    answer : (request: AuthZENEvaluationRequest) => AuthZENDecision | Promise<AuthZENDecision>;

    constructor(answer: FakeClient['answer'] = () => ({ decision: true })) {
        this.answer = answer;
    }

    async evaluate(request: AuthZENEvaluationRequest) : Promise<AuthZENDecision> {
        this.calls.push(request);

        return this.answer(request);
    }

    evaluateMany?: IAuthZENClient['evaluateMany'];

    enableBatch() {
        this.evaluateMany = async (request: AuthZENEvaluationsRequest) => {
            this.batches.push(request);

            return Promise.all((request.evaluations ?? [])
                .map((entry) => this.answer(entry as AuthZENEvaluationRequest)));
        };

        return this;
    }
}

/**
 * A catalog whose grant tree holds a `secret` type this process does not
 * register: the grant keeps it as a withheld node.
 */
function input(grantPolicies: string[] = ['secret'], definitionOverrides: Record<string, unknown> = {}) {
    return {
        catalog: {
            policies: {
                binding: { type: 'permissionBinding' },
                secret: { type: 'secret', level: 3 },
                visible: { type: 'attributes', query: { visible: { $eq: true } } },
            },
            permissions: [{
                name: 'event_read',
                realmId: null,
                clientId: null,
                decisionStrategy: null,
                policies: ['binding'],
                ...definitionOverrides,
            }],
        },
        grants: [{
            name: 'event_read',
            realm_id: (definitionOverrides.realmId as string | undefined) ?? null,
            client_id: (definitionOverrides.clientId as string | undefined) ?? null,
            realm_scope: 'any' as const,
            policies: grantPolicies,
        }],
        identity,
    };
}

async function allowed(evaluator: IPermissionEvaluator, run: (e: IPermissionEvaluator) => Promise<void>) {
    try {
        await run(evaluator);

        return true;
    } catch (e) {
        if (isPermissionError(e)) {
            return false;
        }

        throw e;
    }
}

function record(data: Record<string, unknown> = {}) {
    return new PolicyData({
        [BuiltInPolicyType.ATTRIBUTES]: {
            id: 'r1',
            visible: true,
            ...data,
        },
        [BuiltInPolicyType.REALM_MATCH]: realmA,
    });
}

describe('authorization evaluator fallback', () => {
    it('denies a withheld node without a fallback', async () => {
        const evaluator = await createAuthorizationEvaluator(input());

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record() }))).toBe(false);
    });

    it('forwards the whole permission and uses the decision', async () => {
        const client = new FakeClient(() => ({ decision: true }));
        const evaluator = await createAuthorizationEvaluator(input(), { fallback: { client } });

        expect(await allowed(evaluator, (e) => e.evaluate({
            name: 'event_read',
            data: record({ name: 'x' }),
        }))).toBe(true);

        expect(client.calls).toHaveLength(1);
        expect(client.calls[0]).toEqual({
            subject: {
                type: 'user',
                id: identity.id,
                properties: { realmId: realmA, clientId: null },
            },
            action: { name: 'event_read' },
            resource: {
                type: 'record',
                id: 'r1',
                properties: {
                    id: 'r1',
                    visible: true,
                    name: 'x',
                },
            },
            context: { [BuiltInPolicyType.REALM_MATCH]: realmA },
        });

        client.answer = () => ({ decision: false });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record() }))).toBe(false);
    });

    it('names the definition owner in the action', async () => {
        const client = new FakeClient();
        const evaluator = await createAuthorizationEvaluator(
            input(['secret'], { realmId: realmA, clientId: clientA }),
            { fallback: { client } },
        );

        await evaluator.evaluate({
            name: 'event_read',
            realmId: realmA,
            clientId: clientA,
            data: record(),
        });

        expect(client.calls[0]!.action).toEqual({
            name: 'event_read',
            properties: { realmId: realmA, clientId: clientA },
        });
    });

    it('never forwards a locally settled false', async () => {
        const client = new FakeClient();
        // a UNANIMOUS composite: the attributes child fails, which settles it
        const evaluator = await createAuthorizationEvaluator({
            ...input(['tree']),
            catalog: {
                ...input().catalog,
                policies: {
                    ...input().catalog.policies,
                    tree: {
                        type: 'composite',
                        decisionStrategy: 'unanimous',
                        children: [
                            { type: 'secret', level: 3 },
                            { type: 'attributes', query: { visible: { $eq: true } } },
                        ],
                    },
                },
            },
        }, { fallback: { client } });

        expect(await allowed(evaluator, (e) => e.evaluate({
            name: 'event_read',
            data: record({ visible: false }),
        }))).toBe(false);
        expect(client.calls).toHaveLength(0);
    });

    it('fails closed on an error and reports it', async () => {
        const errors : unknown[] = [];
        const client = new FakeClient(() => {
            throw new Error('down');
        });
        const evaluator = await createAuthorizationEvaluator(input(), {
            fallback: {
                client,
                onError: (e) => {
                    errors.push(e);
                },
            },
        });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record() }))).toBe(false);
        expect(errors).toHaveLength(1);
    });

    it('forwards a pre-gate without the record and keeps a full evaluation without one local', async () => {
        const client = new FakeClient();
        const evaluator = await createAuthorizationEvaluator(input(), { fallback: { client } });

        expect(await allowed(evaluator, (e) => e.preEvaluate({ name: 'event_read' }))).toBe(true);
        expect(client.calls).toHaveLength(1);
        expect(client.calls[0]!.resource).toEqual({ type: 'record', id: '' });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read' }))).toBe(false);
        expect(client.calls).toHaveLength(1);
    });

    it('compiles a forwardable permission to a per-row check', async () => {
        const client = new FakeClient();
        const evaluator = await createAuthorizationEvaluator(input(), { fallback: { client } });

        expect(await evaluator.compile({ name: 'event_read' })).toEqual({ verdict: 'post' });
        expect(client.calls).toHaveLength(0);
    });

    it('forwards a definition this copy cannot project', async () => {
        const client = new FakeClient();
        const base = input([]);
        const evaluator = await createAuthorizationEvaluator({
            ...base,
            catalog: {
                ...base.catalog,
                permissions: [{ ...base.catalog.permissions[0]!, policies: ['binding', 'secret'] }],
            },
        }, { fallback: { client } });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record() }))).toBe(true);
        expect(client.calls).toHaveLength(1);
    });

    it('forwards a grant policy confirmed absent, never a grant of a permission confirmed absent', async () => {
        const client = new FakeClient();
        const base = input(['gone']);
        const evaluator = await createAuthorizationEvaluator({
            ...base,
            grants: [
                ...base.grants,
                {
                    ...base.grants[0]!,
                    name: 'report_read',
                    policies: [],
                },
            ],
        }, {
            fallback: { client },
            catalogAbsent: new Set(['policy:gone', 'permission:*/*/report_read']),
        });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record() }))).toBe(true);
        expect(client.calls).toHaveLength(1);

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'report_read', data: record() }))).toBe(false);
        expect(client.calls).toHaveLength(1);
    });

    it('forwards from a snapshot evaluator', async () => {
        const client = new FakeClient();
        const snapshot = await buildAuthorizationSnapshot({ catalog: input().catalog, grants: input().grants });

        expect(JSON.stringify(snapshot)).toContain(AUTHORIZATION_POLICY_WITHHELD_TYPE);

        const evaluator = await createAuthorizationSnapshotEvaluator({ snapshot, identity }, { fallback: { client } });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record() }))).toBe(true);
        expect(client.calls).toHaveLength(1);
    });

    it('keeps the cached decisions of records differing only in a pattern apart', async () => {
        const client = new FakeClient((request) => ({ decision: String(request.resource?.properties?.pattern) === '/^a/' }));
        const evaluator = await createAuthorizationEvaluator(input(), { fallback: { client, cacheTtl: 120_000 } });

        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record({ pattern: /^a/ }) }))).toBe(true);
        expect(await allowed(evaluator, (e) => e.evaluate({ name: 'event_read', data: record({ pattern: /^b/ }) }))).toBe(false);
        expect(client.calls).toHaveLength(2);
    });

    it('caches a decision for cacheTtl, capped by its max-age, and reports its expiry', async () => {
        let now = 1_000_000;
        const client = new FakeClient(() => ({ decision: true }));
        const fallback : AuthorizationEvaluatorFallback = {
            client,
            cacheTtl: 120_000,
            now: () => now,
        };
        const evaluator = await createAuthorizationEvaluator(input(), { fallback });

        const transitions = createPolicyTransitionCollector();

        await evaluator.evaluate({
            name: 'event_read',
            data: record(),
            options: { transitions },
        });
        expect(transitions.next?.getTime()).toEqual(now + 120_000);

        now += 10_000;
        await evaluator.evaluate({ name: 'event_read', data: record() });
        expect(client.calls).toHaveLength(1);

        now += 120_000;
        await evaluator.evaluate({ name: 'event_read', data: record() });
        expect(client.calls).toHaveLength(2);

        // the answer's max-age caps both the cache and the reported expiry
        client.answer = () => ({ decision: true, maxAge: 5 });

        const capped = createPolicyTransitionCollector();

        await evaluator.evaluate({
            name: 'event_read',
            data: record({ other: 1 }),
            options: { transitions: capped },
        });
        expect(capped.next?.getTime()).toEqual(now + 5_000);
    });

    it('sends concurrent forwards as one batch', async () => {
        const client = new FakeClient((request) => ({ decision: request.resource.id !== 'r2' })).enableBatch();
        const evaluator = await createAuthorizationEvaluator(input(), { fallback: { client } });

        const outcomes = await Promise.all(['r1', 'r2', 'r3'].map((id) => allowed(
            evaluator,
            (e) => e.evaluate({ name: 'event_read', data: record({ id }) }),
        )));

        expect(outcomes).toEqual([true, false, true]);
        expect(client.batches).toHaveLength(1);
        expect(client.batches[0]!.evaluations).toHaveLength(3);
    });
});
