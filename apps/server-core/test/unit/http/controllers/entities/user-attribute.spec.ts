/*
 * Copyright (c) 2022-2024.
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
import type { User, UserAttribute } from '@authup/core-kit';
import { PermissionName, REALM_MASTER_NAME } from '@authup/core-kit';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakeClient,
    createFakeUser,
    createFakeUserAttribute,
    expectClientError,
    httpRequest,
    setUserSelfManageDeniedNames,
} from '../../../../utils/index.ts';

describe('src/http/controllers/user-attribute', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function readUserAttributes(userId: string) : Promise<Record<string, unknown>> {
        const response = await httpRequest(suite, 'GET', `/users/${userId}?fields=%2Battributes`, { headers: { authorization: `Basic ${Buffer.from('admin:start123').toBase64()}` } });
        const body = await response.json();

        return body.data.attributes;
    }

    it('should create, read, update, delete resource', async () => {
        const attribute = createFakeUserAttribute();
        const { data: response } = await suite.client.userAttribute.create(attribute);

        expect(response.name).toEqual(attribute.name);
        expect(response.value).toEqual(attribute.value);
    });

    // #3671: a numeric-looking string reads back as a string on every surface
    it('keeps a numeric-looking value a string', async () => {
        const name = `numeric_${Date.now()}`;
        const { data: created } = await suite.client.userAttribute.create({ name, value: '123' });

        const { data: read } = await suite.client.userAttribute.getOne(created.id);

        expect(read.value).toBe('123');

        expect((await readUserAttributes(created.userId))[name]).toBe('123');

        await suite.client.userAttribute.delete(created.id);
    });

    it.each([
        [true, 'boolean'],
        [42, 'number'],
        [['dev', 'ops'], 'json'],
        [{ team: 'a' }, 'json'],
        ['true', 'string'],
    ])('keeps the type of %j on every read', async (value, valueType) => {
        const name = `typed_${Date.now()}_${valueType}`;
        const { data: created } = await suite.client.userAttribute.create({ name, value });

        expect(created.value).toEqual(value);
        expect(created.valueType).toEqual(valueType);
        expect(created.kind).toEqual('custom');

        const { data: read } = await suite.client.userAttribute.getOne(created.id);

        expect(read.value).toEqual(value);
        expect(read.valueType).toEqual(valueType);

        expect((await readUserAttributes(created.userId))[name]).toEqual(value);

        await suite.client.userAttribute.delete(created.id);
    });

    it('decodes a value a fields projection selects without its type', async () => {
        const name = `projected_${Date.now()}`;
        const { data: created } = await suite.client.userAttribute.create({ name, value: 42 });

        const { data: rows } = await suite.client.userAttribute.getMany({
            fields: ['name', 'value'],
            filters: { id: created.id },
        });

        expect(rows).toHaveLength(1);
        expect(rows[0].value).toBe(42);

        await suite.client.userAttribute.delete(created.id);
    });

    it('re-encodes a row on update', async () => {
        const name = `updated_${Date.now()}`;
        const { data: created } = await suite.client.userAttribute.create({ name, value: 'x' });

        expect(created).not.toHaveProperty('valueHash');

        const { data: retyped } = await suite.client.userAttribute.update(created.id, { value: { a: 1 } });

        expect(retyped.value).toEqual({ a: 1 });
        expect(retyped.valueType).toEqual('json');
        expect(retyped).not.toHaveProperty('valueHash');

        const { data: read } = await suite.client.userAttribute.getOne(created.id);

        expect(read.value).toEqual({ a: 1 });

        await expectClientError(
            () => suite.client.userAttribute.update(created.id, { name: 'colorMode', value: 'dark' }),
            { status: 400 },
        );

        await suite.client.userAttribute.delete(created.id);
    });

    it('refuses a second row of the same name', async () => {
        const name = `duplicate_${Date.now()}`;
        const { data: created } = await suite.client.userAttribute.create({ name, value: 1 });

        await expectClientError(
            () => suite.client.userAttribute.create({ name, value: 2 }),
            { status: 409 },
        );

        await suite.client.userAttribute.delete(created.id);
    });

    it('refuses a row named like a property and writes the property through the user', async () => {
        await expectClientError(
            () => suite.client.userAttribute.create({ name: 'locale', value: 'de' }),
            { status: 400 },
        );

        const { data: me } = await suite.client.user.getOne('admin');
        const { data: updated } = await suite.client.user.update(me.id, { locale: 'de' });

        expect(updated.locale).toEqual('de');

        await suite.client.user.update(me.id, { locale: null });
    });

    /**
     * Naming the owner through the `user` relation keeps working, but only its
     * id is taken: the object is dropped before anything reads it, since its
     * `realmId` would otherwise gate USER_UPDATE against a realm of the
     * caller's choosing. Ignoring it outright leaves no target at all, turns
     * the self-target branch true and writes the row onto the CALLER with a
     * 201 -- an owner silently swapped for another.
     */
    it('creates for the user a body names through the relation, not for the caller', async () => {
        const { data: target } = await suite.client.user.create(createFakeUser());
        const name = `owner_probe_${Date.now()}`;

        const response = await httpRequest(suite, 'POST', '/user-attributes', {
            headers: {
                Authorization: `Basic ${Buffer.from('admin:start123').toBase64()}`,
                'content-type': 'application/json',
            },
            body: JSON.stringify({
                user: { id: target.id },
                name,
                value: 'dark',
            }),
        });

        expect(response.status).toEqual(201);

        const { data: rows } = await suite.client.userAttribute.getMany({ filters: { name } });

        expect(rows).toHaveLength(1);
        expect(rows[0].userId).toEqual(target.id);
        expect(rows[0].realmId).toEqual(target.realmId);
    });

    it('creates for another user when the owner is named by userId', async () => {
        const { data: target } = await suite.client.user.create(createFakeUser());
        const attribute = createFakeUserAttribute();

        const { data: response } = await suite.client.userAttribute.create({
            ...attribute,
            userId: target.id,
        });

        expect(response.userId).toEqual(target.id);
        expect(response.realmId).toEqual(target.realmId);
    });

    describe('a body id (self-manage bearer)', () => {
        const password = 'user-attribute-self-password-123';

        let self: User;
        let token: string;
        let foreign: UserAttribute;

        async function send(path: string, body: Record<string, any>) {
            return httpRequest(suite, 'POST', path, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
            });
        }

        async function expectForeignUntouched() {
            const { data } = await suite.client.userAttribute.getOne(foreign.id);

            expect(data).toMatchObject({
                userId: foreign.userId,
                realmId: foreign.realmId,
                name: foreign.name,
                value: foreign.value,
            });
        }

        beforeAll(async () => {
            const { data: created } = await suite.client.user.create({
                ...createFakeUser(),
                password,
                active: true,
            });

            self = created;

            const { data: permission } = await suite.client.permission.getOne(PermissionName.USER_SELF_MANAGE);

            await suite.client.userPermission.create({
                userId: self.id,
                permissionId: permission.id,
                realmScope: RealmScope.OWN,
            });

            const response = await suite.client.token.createWithPassword({
                username: self.name,
                password,
                realm_name: REALM_MASTER_NAME,
            });

            token = response.access_token;

            const { data: other } = await suite.client.user.create(createFakeUser());
            const { data } = await suite.client.userAttribute.create({
                userId: other.id,
                name: `foreign_${Date.now()}`,
                value: 'foreign-value',
            });

            foreign = data;
        });

        // the built-in denylist names `attributes` (#4038)
        it('refuses a self write while the self-manage denylist names attributes', async () => {
            const response = await send('/user-attributes', {
                name: `denied_${Date.now()}`,
                value: 'v',
            });

            expect(response.status).toEqual(403);
        });

        describe('with attributes re-allowed by the operator', () => {
            let previous: string[];

            beforeAll(async () => {
                previous = await setUserSelfManageDeniedNames(suite, (names) => names.filter((name) => name !== 'attributes'));
            });

            afterAll(async () => {
                await setUserSelfManageDeniedNames(suite, () => previous);
            });

            it('never retargets a create onto another row', async () => {
                const response = await send('/user-attributes', {
                    id: foreign.id,
                    name: `created_with_id_${Date.now()}`,
                    value: 'v',
                });

                expect(response.status).toEqual(201);

                const body = await response.json();

                expect(body.data.id).not.toEqual(foreign.id);
                expect(body.data.userId).toEqual(self.id);

                await expectForeignUntouched();
            });

            it('never retargets an update onto another row', async () => {
                const created = await send('/user-attributes', {
                    name: `own_${Date.now()}`,
                    value: 'v',
                });

                expect(created.status).toEqual(201);

                const { data: own } = await created.json();

                const response = await send(`/user-attributes/${own.id}`, {
                    id: foreign.id,
                    name: `renamed_${Date.now()}`,
                    value: 'overwritten',
                });

                expect(response.status).toEqual(202);

                const body = await response.json();

                expect(body.data.id).toEqual(own.id);
                expect(body.data.userId).toEqual(self.id);

                await expectForeignUntouched();
            });

            it('keeps a name that is a relation of the user under attributes', async () => {
                const response = await send('/user-attributes', {
                    name: 'realm',
                    value: 'shadowed',
                });

                expect(response.status).toEqual(201);

                const { data: user } = await suite.client.user.getOne(self.id);

                expect(user.realm).toBeUndefined();
            });

            it('refuses a name that is not a string', async () => {
                const response = await send('/user-attributes', {
                    name: ['email'],
                    value: 'attacker@example.com',
                });

                expect(response.status).toEqual(400);

                const { data: user } = await suite.client.user.getOne(self.id);

                expect((user as Record<string, any>).email).not.toEqual('attacker@example.com');
            });
        });
    });
    describe('a USER_READ grant bound to a policy on user fields', () => {
        let reader: HTTPClient;
        let attribute: UserAttribute;

        beforeAll(async () => {
            const { data: realm } = await suite.client.realm.getOne(REALM_MASTER_NAME);
            const { data: user } = await suite.client.user.create({ ...createFakeUser(), realmId: realm.id });

            ({ data: attribute } = await suite.client.userAttribute.create({
                ...createFakeUserAttribute(),
                userId: user.id,
            }));

            const secret = 'user-attribute-user-policy';
            const { data: policy } = await suite.client.policy.create({
                name: 'user-attribute-user-policy',
                type: BuiltInPolicyType.ATTRIBUTES,
                invert: false,
                query: { active: { $eq: true } },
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
            const { data: permission } = await suite.client.permission.getOne(PermissionName.USER_READ);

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

            reader = new HTTPClient({ baseURL: suite.baseURL });
            reader.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });
        });

        it('lists the attributes the per-row gate admits instead of failing the query', async () => {
            const { data } = await reader.userAttribute.getMany();

            let readable: boolean;

            try {
                await reader.userAttribute.getOne(attribute.id);
                readable = true;
            } catch {
                readable = false;
            }

            expect(data.some((row) => row.id === attribute.id)).toEqual(readable);
        });
    });
});
