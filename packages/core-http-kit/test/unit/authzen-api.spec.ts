/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TransportRequest } from 'hapic';
import { describe, expect, it } from 'vitest';
import { Client, createAuthZENClient, createAuthZENCredentialsClient } from '../../src/index.ts';
import type { ClientOptions } from '../../src/index.ts';

type Transport = NonNullable<ClientOptions['transport']>;

type Answer = {
    status: number,
    body: unknown,
    headers?: Record<string, string>
};

function createTransport(handler: (request: TransportRequest) => Answer) {
    const requests : TransportRequest[] = [];
    const transport : Transport = {
        dispatch: async (request) => {
            requests.push(request);

            const {
                status,
                body,
                headers,
            } = handler(request);

            return new Response(JSON.stringify(body), {
                status,
                headers: { 'content-type': 'application/json', ...headers },
            });
        },
    };

    return { transport, requests };
}

const request = {
    subject: { type: 'user', id: 'u1' },
    action: { name: 'event_read' },
    resource: { type: 'record', id: 'r1' },
};

function pathOf(request: TransportRequest) {
    return new URL(request.url).pathname;
}

describe('src/domains/workflows/authzen', () => {
    it('posts an evaluation and reads its max-age', async () => {
        const { transport, requests } = createTransport(() => ({
            status: 200,
            body: { decision: true },
            headers: { 'cache-control': 'private, no-cache, max-age=30' },
        }));
        const client = new Client({ baseURL: 'http://authup.test', transport });

        await expect(client.authzen.evaluateWithMaxAge(request)).resolves.toEqual({
            data: { decision: true },
            maxAge: 30,
        });
        await expect(client.authzen.evaluate(request)).resolves.toEqual({ decision: true });

        expect(pathOf(requests[0]!)).toEqual('/access/v1/evaluation');
        expect(requests[0]!.method).toEqual('POST');
    });

    it('posts the batch form and reads the metadata', async () => {
        const { transport, requests } = createTransport((req) => (req.method === 'GET' ?
            { status: 200, body: { policy_decision_point: 'http://authup.test' } } :
            { status: 200, body: { evaluations: [{ decision: true }, { decision: false }] } }));
        const client = new Client({ baseURL: 'http://authup.test', transport });

        const response = await client.authzen.evaluateMany({ ...request, evaluations: [{}, {}] });

        expect(response).toEqual({ evaluations: [{ decision: true }, { decision: false }] });
        await expect(client.authzen.getConfiguration()).resolves.toEqual({ policy_decision_point: 'http://authup.test' });

        expect(requests.map(pathOf)).toEqual(['/access/v1/evaluations', '/.well-known/authzen-configuration']);
    });

    it('adapts the client to the decision port and refuses a non-boolean answer', async () => {
        let body : unknown = { evaluations: [{ decision: false }] };
        const { transport } = createTransport(() => ({ status: 200, body }));
        const decider = createAuthZENClient(new Client({ baseURL: 'http://authup.test', transport }));

        await expect(decider.evaluateMany!({ evaluations: [request] })).resolves.toEqual([{ decision: false }]);

        body = { decision: 'yes' };

        await expect(decider.evaluate(request)).rejects.toThrow();
    });

    it('mints a client credentials token when authup asks for one', async () => {
        const { transport, requests } = createTransport((req) => {
            if (pathOf(req) === '/token') {
                return {
                    status: 200,
                    body: {
                        access_token: 'minted',
                        expires_in: 900,
                        token_type: 'Bearer',
                    },
                };
            }

            const authorization = new Headers(req.headers as HeadersInit).get('authorization');

            return authorization === 'Bearer minted' ?
                { status: 200, body: { decision: true } } :
                { status: 401, body: { code: 'identity_unauthorized' } };
        });

        const decider = createAuthZENCredentialsClient({
            client: { baseURL: 'http://authup.test', transport },
            credentials: { id: 'rs', secret: 'secret' },
        });

        await expect(decider.evaluate(request)).resolves.toEqual({ decision: true });
        await expect(decider.evaluate(request)).resolves.toEqual({ decision: true });

        expect(requests.map(pathOf)).toEqual([
            '/access/v1/evaluation',
            '/token',
            '/access/v1/evaluation',
            '/access/v1/evaluation',
        ]);
    });
});
