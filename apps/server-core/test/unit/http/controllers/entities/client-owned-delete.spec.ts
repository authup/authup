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
import { BuiltInPolicyType } from '@authup/access';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakePermission,
    createFakeRole,
    expectClientError,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

describe('client delete with owned definitions', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('removes what the client owns and leaves realm definitions alone', async () => {
        const { data: app } = await suite.client.client.create(createFakeClient());

        const { data: permission } = await suite.client.permission.create(createFakePermission({
            name: 'app:read',
            clientId: app.id,
        }));
        const { data: root } = await suite.client.policy.create({
            name: 'app-gate',
            type: BuiltInPolicyType.COMPOSITE,
            clientId: app.id,
        });
        const first = await suite.client.policy.create(createFakeTimePolicy({
            name: 'app-gate-a',
            clientId: app.id,
            parentId: root.id,
        }));
        const second = await suite.client.policy.create(createFakeTimePolicy({
            name: 'app-gate-b',
            clientId: app.id,
            parentId: root.id,
        }));
        const link = await suite.client.permissionPolicy.create({
            permissionId: permission.id,
            policyId: root.id,
        });
        const { data: role } = await suite.client.role.create(createFakeRole({ clientId: app.id }));
        const grant = await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: permission.id,
            policyId: root.id,
        });

        await suite.client.client.update(app.id, { accessPolicyId: root.id });

        const { data: realmPolicy } = await suite.client.policy.create(createFakeTimePolicy({ name: 'realm-gate' }));
        const { data: realmPermission } = await suite.client.permission.create(createFakePermission({ name: 'realm:read' }));
        const realmLink = await suite.client.permissionPolicy.create({
            permissionId: realmPermission.id,
            policyId: realmPolicy.id,
        });

        await suite.client.client.delete(app.id);

        await expectClientError(() => suite.client.client.getOne(app.id), { status: 404 });
        await expectClientError(() => suite.client.permission.getOne(permission.id), { status: 404 });

        for (const id of [root.id, first.data.id, second.data.id]) {
            await expectClientError(() => suite.client.policy.getOne(id), { status: 404 });
        }

        await expectClientError(() => suite.client.permissionPolicy.getOne(link.data.id), { status: 404 });
        await expectClientError(() => suite.client.rolePermission.getOne(grant.data.id), { status: 404 });

        expect((await suite.client.policy.getOne(realmPolicy.id)).data.id).toEqual(realmPolicy.id);
        expect((await suite.client.permission.getOne(realmPermission.id)).data.id).toEqual(realmPermission.id);
        expect((await suite.client.permissionPolicy.getOne(realmLink.data.id)).data.id).toEqual(realmLink.data.id);
    });
});
