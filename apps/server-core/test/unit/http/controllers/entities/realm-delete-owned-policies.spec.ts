/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakePermission,
    createFakeRealm,
    createFakeRole,
    expectClientError,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

describe('realm delete with client-owned policies', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('deletes a realm whose grants and client gates use client and realm policies', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: role } = await suite.client.role.create(createFakeRole({ realmId: realm.id }));

        const { data: app } = await suite.client.client.create(createFakeClient({ realmId: realm.id }));
        const { data: appRoot } = await suite.client.policy.create({
            name: 'app-gate',
            type: BuiltInPolicyType.COMPOSITE,
            clientId: app.id,
        });

        await suite.client.policy.create(createFakeTimePolicy({
            name: 'app-gate-a',
            clientId: app.id,
            parentId: appRoot.id,
        }));
        await suite.client.policy.create(createFakeTimePolicy({
            name: 'app-gate-b',
            clientId: app.id,
            parentId: appRoot.id,
        }));

        const { data: appPermission } = await suite.client.permission.create(createFakePermission({ clientId: app.id }));

        await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: appPermission.id,
            policyId: appRoot.id,
        });
        await suite.client.client.update(app.id, { accessPolicyId: appRoot.id });

        const { data: other } = await suite.client.client.create(createFakeClient({ realmId: realm.id }));
        const { data: otherPolicy } = await suite.client.policy.create(createFakeTimePolicy({ clientId: other.id }));
        const { data: otherPermission } = await suite.client.permission.create(createFakePermission({ clientId: other.id }));

        await suite.client.permissionPolicy.create({ permissionId: otherPermission.id, policyId: otherPolicy.id });
        await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: otherPermission.id,
            policyId: otherPolicy.id,
        });
        await suite.client.client.update(other.id, { accessPolicyId: otherPolicy.id });

        const { data: realmPolicy } = await suite.client.policy.create(createFakeTimePolicy({ realmId: realm.id }));
        const { data: realmPermission } = await suite.client.permission.create(createFakePermission({ realmId: realm.id }));

        await suite.client.permissionPolicy.create({ permissionId: realmPermission.id, policyId: realmPolicy.id });
        await suite.client.rolePermission.create({
            roleId: role.id,
            permissionId: realmPermission.id,
            policyId: realmPolicy.id,
        });

        const { data: globalRole } = await suite.client.role.create(createFakeRole());
        const { data: globalPermission } = await suite.client.permission.create(createFakePermission());

        await suite.client.rolePermission.create({
            roleId: globalRole.id,
            permissionId: globalPermission.id,
            policyId: realmPolicy.id,
        });

        await suite.client.client.delete(app.id);

        await suite.client.realm.delete(realm.id);

        await expectClientError(() => suite.client.realm.getOne(realm.id), { status: 404 });
        await expectClientError(() => suite.client.client.getOne(other.id), { status: 404 });
        await expectClientError(() => suite.client.policy.getOne(otherPolicy.id), { status: 404 });
        await expectClientError(() => suite.client.policy.getOne(realmPolicy.id), { status: 404 });
        await expectClientError(() => suite.client.permission.getOne(realmPermission.id), { status: 404 });

        const { data: grants } = await suite.client.rolePermission.getMany({ filters: { roleId: role.id } });

        expect(grants).toHaveLength(0);

        const { data: globalGrants } = await suite.client.rolePermission.getMany({ filters: { roleId: globalRole.id } });

        expect(globalGrants).toHaveLength(0);
    });
});
