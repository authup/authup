/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { SystemPolicyName } from '@authup/core-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { BuiltInPolicyType } from '@authup/access';
import { ErrorCode } from '@authup/errors';
import { createNanoID } from '@authup/kit';
import { createTestApplication } from '../../../../../app/index.ts';
import {
    createFakeClient,
    createFakeRealm,
    expectClientError,
    httpRequest,
} from '../../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../../utils/domains/policy.ts';

describe('client-owned policies', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('lets two clients of one realm own a policy of the same name', async () => {
        const { data: a } = await suite.client.client.create(createFakeClient());
        const { data: b } = await suite.client.client.create(createFakeClient());

        const first = await suite.client.policy.create(createFakeTimePolicy({
            name: 'owner-only',
            clientId: a.id,
        }));
        const second = await suite.client.policy.create(createFakeTimePolicy({
            name: 'owner-only',
            clientId: b.id,
        }));

        expect(first.data.clientId).toEqual(a.id);
        expect(first.data.realmId).toEqual(a.realmId);
        expect(second.data.clientId).toEqual(b.id);
        expect(second.data.realmId).toEqual(b.realmId);
    });

    it('refuses a second policy of the same name for one client', async () => {
        const { data: a } = await suite.client.client.create(createFakeClient());

        await suite.client.policy.create(createFakeTimePolicy({
            name: 'owner-twice',
            clientId: a.id,
        }));

        await expectClientError(
            () => suite.client.policy.create(createFakeTimePolicy({
                name: 'owner-twice',
                clientId: a.id,
            })),
            { status: 409 },
        );
    });

    it('takes the owning client realm and refuses another', async () => {
        const { data: a } = await suite.client.client.create(createFakeClient());
        const { data: realm } = await suite.client.realm.create(createFakeRealm());

        await expectClientError(
            () => suite.client.policy.create(createFakeTimePolicy({
                name: 'owner-realm',
                clientId: a.id,
                realmId: realm.id,
            })),
            { status: 400 },
        );
    });

    it('addresses the client row on a name-key upsert', async () => {
        const { data: a } = await suite.client.client.create(createFakeClient());
        const global = await suite.client.policy.create(createFakeTimePolicy({ name: 'upsert-foo' }));
        const headers = {
            authorization: `Basic ${Buffer.from('admin:start123').toBase64()}`,
            'content-type': 'application/json',
        };
        const body = JSON.stringify(createFakeTimePolicy({ name: 'upsert-foo', clientId: a.id }));

        const first = await httpRequest(suite, 'PUT', '/policies/upsert-foo', { headers, body });

        expect(first.status).toEqual(201);

        const firstData = (await first.json()).data;

        expect(firstData.clientId).toEqual(a.id);
        expect(firstData.id).not.toEqual(global.data.id);

        const second = await httpRequest(suite, 'PUT', '/policies/upsert-foo', { headers, body });

        expect(second.status).toEqual(202);
        expect((await second.json()).data.id).toEqual(firstData.id);

        const stored = await suite.client.policy.getOne(global.data.id);

        expect(stored.data.clientId ?? null).toBeNull();
    });

    it('attaches the global system.default even when a realm or client policy shares the name', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());

        const { data: realmPolicy } = await suite.client.policy.create(createFakeTimePolicy({
            name: SystemPolicyName.DEFAULT,
            realmId: realm.id,
        }));

        const { data: owner } = await suite.client.client.create(createFakeClient());

        const { data: clientPolicy } = await suite.client.policy.create(createFakeTimePolicy({
            name: SystemPolicyName.DEFAULT,
            clientId: owner.id,
        }));

        const { data: permission } = await suite.client.permission.create({
            name: 'default_policy_lookup',
            realmId: realm.id,
        });

        const links = await suite.client.permissionPolicy.getMany({ filters: { permissionId: permission.id } });

        expect(links.data).toHaveLength(1);

        const global = await suite.client.policy.getMany({
            filters: {
                name: SystemPolicyName.DEFAULT,
                realmId: null,
                clientId: null,
            },
        });

        expect(global.data).toHaveLength(1);
        expect(links.data[0].policyId).toEqual(global.data[0].id);

        // a server database is shared by every spec file, and others look the
        // global policy up by this name
        await suite.client.policy.delete(realmPolicy.id);
        await suite.client.policy.delete(clientPolicy.id);
    });
    describe('a name key (#4059)', () => {
        const headers = {
            authorization: `Basic ${Buffer.from('admin:start123').toBase64()}`,
            'content-type': 'application/json',
        };

        // the clientless row passes a check, the owned one fails it: the
        // check's outcome tells which row a key resolved
        async function createPair(name: string, options: { clientless: boolean }) {
            const { data: owner } = await suite.client.client.create(createFakeClient());
            const { data: owned } = await suite.client.policy.create({
                name,
                type: BuiltInPolicyType.DATE,
                end: '2000-01-01',
                clientId: owner.id,
            });

            if (!options.clientless) {
                return { owner, owned };
            }

            const { data: clientless } = await suite.client.policy.create({
                name,
                type: BuiltInPolicyType.DATE,
                start: '2000-01-01',
                realmId: owner.realmId,
            });

            return {
                owner,
                owned,
                clientless,
            };
        }

        it('addresses the clientless row, not the namesake a client owns', async () => {
            const name = `name-key-${createNanoID().toLowerCase()}`;
            const { owner, clientless } = await createPair(name, { clientless: true });

            const read = await httpRequest(suite, 'GET', `/realms/${owner.realmId}/policies/${name}`, { headers });

            expect(read.status).toEqual(200);
            expect((await read.json()).data.id).toEqual(clientless!.id);

            const check = await httpRequest(suite, 'POST', `/realms/${owner.realmId}/policies/${name}/check`, { headers, body: '{}' });

            expect(check.status).toEqual(202);
            expect((await check.json()).status).toEqual('success');
        });

        it('addresses the row a client owns with that client', async () => {
            const name = `name-key-${createNanoID().toLowerCase()}`;
            const { owner, owned } = await createPair(name, { clientless: true });

            const read = await httpRequest(suite, 'GET', `/policies/${name}?clientId=${owner.id}`, { headers });

            expect(read.status).toEqual(200);
            expect((await read.json()).data.id).toEqual(owned.id);

            const check = await httpRequest(suite, 'POST', `/policies/${name}/check?clientId=${owner.id}`, { headers, body: '{}' });

            expect((await check.json()).status).toEqual('error');

            const typed = await suite.client.policy.getOne(name, undefined, { clientId: owner.id });

            expect(typed.data.id).toEqual(owned.id);
            await expect(suite.client.policy.check(name, {}, { clientId: owner.id }))
                .resolves.toMatchObject({ status: 'error' });
        });

        it('answers 404 when only a client owns the name', async () => {
            const name = `name-key-${createNanoID().toLowerCase()}`;
            const { owner } = await createPair(name, { clientless: false });

            const read = await httpRequest(suite, 'GET', `/realms/${owner.realmId}/policies/${name}`, { headers });

            expect(read.status).toEqual(404);

            const check = await httpRequest(suite, 'POST', `/realms/${owner.realmId}/policies/${name}/check`, { headers, body: '{}' });
            const body = await check.json();

            expect(body.status).toEqual('error');
            expect(body.data.code).toEqual(ErrorCode.ENTITY_NOT_FOUND);
        });

        it('checks the global row for a name without a realm', async () => {
            const name = `name-key-${createNanoID().toLowerCase()}`;
            const { owner } = await createPair(name, { clientless: true });

            const realmCheck = await httpRequest(suite, 'POST', `/policies/${name}/check`, { headers, body: '{}' });

            expect((await realmCheck.json()).data.code).toEqual(ErrorCode.ENTITY_NOT_FOUND);

            const { data: global } = await suite.client.policy.create({
                name,
                type: BuiltInPolicyType.DATE,
                end: '2000-01-01',
            });

            const check = await httpRequest(suite, 'POST', `/policies/${name}/check`, { headers, body: '{}' });

            expect((await check.json()).status).toEqual('error');
            expect(global.realmId ?? null).toBeNull();
            expect(owner.realmId).not.toBeNull();
        });
    });
});
