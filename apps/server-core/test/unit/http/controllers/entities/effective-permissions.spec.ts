/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { RealmScope } from '@authup/access';
import { Client } from '@authup/core-http-kit';
import { PermissionName } from '@authup/core-kit';
import { createNanoID } from '@authup/kit';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakeRealm,
    createFakeUser,
    expectClientError,
} from '../../../../utils/index.ts';

describe('http/controllers/entities/effective-permissions', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function createPermission() {
        const { data } = await suite.client.permission.create({ name: createNanoID() });

        return data;
    }

    async function signIn(password: string, name: string) {
        const grant = await suite.client.token.createWithPassword({ username: name, password });
        const client = new Client({ baseURL: suite.baseURL });

        client.setAuthorizationHeader({ type: 'Bearer', token: grant.access_token });

        return client;
    }

    it('should list a user\'s direct and role permissions', async () => {
        const viaRole = await createPermission();
        const direct = await createPermission();

        const { data: role } = await suite.client.role.create({ name: createNanoID() });

        await suite.client.rolePermission.create({ roleId: role.id, permissionId: viaRole.id });

        const { data: user } = await suite.client.user.create(createFakeUser());

        await suite.client.userRole.create({ userId: user.id, roleId: role.id });
        await suite.client.userPermission.create({ userId: user.id, permissionId: direct.id });

        const response = await suite.client.user.getEffectivePermissions(user.id);

        expect(response.meta.total).toEqual(2);

        const byId = new Map(response.data.map((row) => [row.permission.id, row]));

        expect(byId.get(direct.id)!.sources).toEqual([{ type: 'direct' }]);
        expect(byId.get(viaRole.id)!.sources).toEqual([{
            type: 'role',
            role: expect.objectContaining({ id: role.id, name: role.name }),
        }]);
    });

    it('should answer the same for a client', async () => {
        const direct = await createPermission();
        const { data: client } = await suite.client.client.create(createFakeClient());

        await suite.client.clientPermission.create({ clientId: client.id, permissionId: direct.id });

        const response = await suite.client.client.getEffectivePermissions(client.id);

        expect(response.data.map((row) => row.permission.id)).toEqual([direct.id]);
        expect(response.data[0].sources).toEqual([{ type: 'direct' }]);
    });

    it('should resolve @me without PERMISSION_CHECK', async () => {
        const password = 'start123-effective-me';
        const { data: user } = await suite.client.user.create(createFakeUser({ password }));
        const client = await signIn(password, user.name);

        const response = await client.user.getEffectivePermissions('@me');

        expect(response.data).toEqual([]);
    });

    it('should refuse without PERMISSION_CHECK', async () => {
        const password = 'start123-effective-denied';
        const { data: user } = await suite.client.user.create(createFakeUser({ password }));
        const { data: other } = await suite.client.user.create(createFakeUser());
        const client = await signIn(password, user.name);

        await expectClientError(() => client.user.getEffectivePermissions(other.id), { status: 403 });
    });

    it('should refuse a subject of a foreign realm', async () => {
        const { data: check } = await suite.client.permission.getOne(PermissionName.PERMISSION_CHECK);

        const password = 'start123-effective-realm';
        const { data: checker } = await suite.client.user.create(createFakeUser({ password }));

        await suite.client.userPermission.create({
            userId: checker.id,
            permissionId: check.id,
            realmScope: RealmScope.OWN,
        });

        const client = await signIn(password, checker.name);

        const { data: local } = await suite.client.user.create(createFakeUser());
        const inRealm = await client.user.getEffectivePermissions(local.id);

        expect(inRealm.data).toEqual([]);

        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: foreign } = await suite.client.user.create(createFakeUser({ realmId: realm.id }));

        await expectClientError(() => client.user.getEffectivePermissions(foreign.id), { status: 403 });
    });

    it('should answer 404 for an unknown id', async () => {
        await expectClientError(() => suite.client.user.getEffectivePermissions(randomUUID()), { status: 404 });
    });
});
