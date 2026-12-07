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
import { BuiltInPolicyType, RealmScope } from '@authup/access';
import { Client as HTTPClient } from '@authup/core-http-kit';
import { PermissionName, REALM_MASTER_NAME } from '@authup/core-kit';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeClient, createFakeRole } from '../../../../utils/index.ts';

describe('src/http/controllers/role-attribute', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it.each([
        [true, 'boolean'],
        [7, 'number'],
        [['a'], 'json'],
        ['7', 'string'],
    ])('keeps the type of %j on every read', async (value, valueType) => {
        const { data: role } = await suite.client.role.create(createFakeRole());
        const { data: created } = await suite.client.roleAttribute.create({
            name: 'tier',
            value,
            roleId: role.id,
        });

        expect(created.value).toEqual(value);
        expect(created.valueType).toEqual(valueType);
        expect(created.kind).toEqual('custom');

        const { data: read } = await suite.client.roleAttribute.getOne(created.id);

        expect(read.value).toEqual(value);

        const { data: rows } = await suite.client.roleAttribute.getMany({ filters: { roleId: role.id } });

        expect(rows.map((row) => row.value)).toEqual([value]);

        await suite.client.role.delete(role.id);
    });
    it('lists under a ROLE_READ grant bound to a policy on role fields', async () => {
        const { data: realm } = await suite.client.realm.getOne(REALM_MASTER_NAME);
        const { data: role } = await suite.client.role.create({ ...createFakeRole(), realmId: realm.id });
        const { data: attribute } = await suite.client.roleAttribute.create({
            name: 'tier',
            value: 'gold',
            roleId: role.id,
        });

        const secret = 'role-attribute-role-policy';
        const { data: policy } = await suite.client.policy.create({
            name: 'role-attribute-role-policy',
            type: BuiltInPolicyType.ATTRIBUTES,
            invert: false,
            query: { builtIn: { $eq: false } },
        } as any);

        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            realmId: realm.id,
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: permission } = await suite.client.permission.getOne(PermissionName.ROLE_READ);

        await suite.client.clientPermission.create({
            clientId: client.id,
            permissionId: permission.id,
            realmScope: RealmScope.OWN,
            policyId: policy.id,
        });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });

        const reader = new HTTPClient({ baseURL: suite.baseURL });

        reader.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        const { data } = await reader.roleAttribute.getMany();

        let readable: boolean;

        try {
            await reader.roleAttribute.getOne(attribute.id);
            readable = true;
        } catch {
            readable = false;
        }

        expect(data.some((row) => row.id === attribute.id)).toEqual(readable);
    });
});
