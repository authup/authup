/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { Client, isClientErrorDueOutage } from '../../src/index.ts';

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
