/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import {
    Client,
    isClientErrorDueGrantRefusal,
    isClientErrorDueOutage,
    isClientErrorEndingSession,
} from '../../src/index.ts';

function createClient(dispatch: () => Promise<Response>) {
    return new Client({ baseURL: 'http://authup.test', transport: { dispatch } });
}

describe('isClientErrorDueOutage', () => {
    it.each([408, 429, 500, 503])('should read a %i as an outage', async (status) => {
        const client = createClient(async () => new Response('{}', { status }));

        expect(isClientErrorDueOutage(await client.status.get().catch((e: unknown) => e))).toBe(true);
    });

    it.each([400, 401, 403])('should read a %i as an answer', async (status) => {
        const client = createClient(async () => new Response('{}', { status }));

        expect(isClientErrorDueOutage(await client.status.get().catch((e: unknown) => e))).toBe(false);
    });

    it('should read a request without an answer as an outage', async () => {
        const client = new Client({ baseURL: 'http://127.0.0.1:1' });

        expect(isClientErrorDueOutage(await client.status.get().catch((e: unknown) => e))).toBe(true);
    });

    it('should not read an error of another kind as an outage', () => {
        expect(isClientErrorDueOutage(new Error('boom'))).toBe(false);
    });
});

describe('isClientErrorEndingSession', () => {
    function answer(status: number, body: Record<string, unknown>) {
        const client = createClient(async () => new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
        }));

        return client.status.get().catch((e: unknown) => e);
    }

    it.each([
        [401, {}],
        [400, { error: 'invalid_grant' }],
        [400, { error: 'invalid_client' }],
        [400, { error: 'unauthorized_client' }],
    ])('should read a %i %j as a refusal of the grant', async (status, body) => {
        const error = await answer(status, body);

        expect(isClientErrorDueGrantRefusal(error)).toBe(true);
        expect(isClientErrorEndingSession(error)).toBe(true);
    });

    it.each([
        [403, {}],
        [404, {}],
        [400, {}],
        [400, { error: 'invalid_request' }],
        [503, {}],
    ])('should keep the session on a %i %j', async (status, body) => {
        const error = await answer(status, body);

        expect(isClientErrorDueGrantRefusal(error)).toBe(false);
        expect(isClientErrorEndingSession(error)).toBe(false);
    });

    it('should keep the session on a request without an answer', async () => {
        const client = new Client({ baseURL: 'http://127.0.0.1:1' });

        expect(isClientErrorEndingSession(await client.status.get().catch((e: unknown) => e))).toBe(false);
    });

    it('should end the session on a failure that is no HTTP answer', () => {
        expect(isClientErrorEndingSession(new Error('No refresh token available.'))).toBe(true);
    });
});
