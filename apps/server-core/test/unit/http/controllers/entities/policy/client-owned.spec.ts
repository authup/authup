/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { SystemPolicyName } from '@authup/access';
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

        await suite.client.policy.create(createFakeTimePolicy({
            name: SystemPolicyName.DEFAULT,
            realmId: realm.id,
        }));

        const { data: owner } = await suite.client.client.create(createFakeClient());

        await suite.client.policy.create(createFakeTimePolicy({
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
    });
});
