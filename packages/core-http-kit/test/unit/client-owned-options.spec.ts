/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { FakeClient } from '../../src/testing/index.ts';
import { createFakeClient } from '../../src/testing/index.ts';

const CLIENT_ID = '00000000-0000-4000-8000-00000000000c';

type Call = (client: FakeClient, clientId?: string) => Promise<unknown>;

const calls : Record<string, [Call, string]> = {
    'permission.getOne': [(c, clientId) => c.permission.getOne('foo', undefined, { clientId }), 'permissions/foo'],
    'permission.check': [(c, clientId) => c.permission.check('foo', {}, { clientId }), 'permissions/foo/check'],
    'role.getOne': [(c, clientId) => c.role.getOne('foo', undefined, { clientId }), 'roles/foo'],
    'policy.getOne': [(c, clientId) => c.policy.getOne('foo', undefined, { clientId }), 'policies/foo'],
    'policy.getOneExpanded': [(c, clientId) => c.policy.getOneExpanded('foo', undefined, { clientId }), 'policies/foo/expanded'],
    'policy.check': [(c, clientId) => c.policy.check('foo', {}, { clientId }), 'policies/foo/check'],
};

describe('client-owned request options', () => {
    describe.each(Object.keys(calls))('%s', (name) => {
        const [call, path] = calls[name];

        it('should name the owning client in the query', async () => {
            const client = createFakeClient();

            await call(client, CLIENT_ID).catch(() => undefined);

            expect(client.requests[0].url).toEqual(`${path}?clientId=${CLIENT_ID}`);
        });

        it('should send no client without one', async () => {
            const client = createFakeClient();

            await call(client).catch(() => undefined);

            expect(client.requests[0].url).toEqual(path);
        });
    });

    it('should append the client after a record query', async () => {
        const client = createFakeClient();

        await client.policy.getOne('foo', { fields: ['name'] }, { clientId: CLIENT_ID }).catch(() => undefined);

        expect(client.requests[0].url).toMatch(new RegExp(`^policies/foo\\?.+&clientId=${CLIENT_ID}$`));
    });
});
