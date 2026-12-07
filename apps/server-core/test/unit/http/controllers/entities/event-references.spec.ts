/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Client as HTTPClient } from '@authup/core-http-kit';
import type { Event } from '@authup/core-kit';
import { EntityType, EventName, PermissionName } from '@authup/core-kit';
import type { ICondition } from '@rapiq/core';
import { and, eq, gte } from '@rapiq/core';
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
    createFakeRealm,
    createFakeUser,
    httpRequest,
} from '../../../../utils/index.ts';

describe('event (references)', () => {
    const suite = createTestApplication();

    let userId: string;
    let roleId: string;
    let userRoleId: string;
    let realmAdminB: HTTPClient;
    let userBId: string;
    let selfUser: HTTPClient;
    let selfUserId: string;
    let otherUserId: string;

    beforeAll(async () => {
        await suite.setup();

        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: role } = await suite.client.role.create({ name: 'event-references-role' });
        const { data: userRole } = await suite.client.userRole.create({ userId: user.id, roleId: role.id });

        userId = user.id;
        roleId = role.id;
        userRoleId = userRole.id;

        const { data: realmB } = await suite.client.realm.create(createFakeRealm());
        const password = 'event-references-realm-admin-pw';
        const { data: adminUser } = await suite.client.user.create(
            createFakeUser({ realmId: realmB.id, password }),
        );
        const { data: adminRole } = await suite.client.role.getOne('realm_admin');

        await suite.client.userRole.create({ userId: adminUser.id, roleId: adminRole.id });

        const token = await suite.client.token.createWithPassword({
            username: adminUser.name,
            password,
            realm_id: realmB.id,
        });

        realmAdminB = new HTTPClient({ baseURL: suite.baseURL });
        realmAdminB.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });

        const { data: userB } = await suite.client.user.create(createFakeUser({ realmId: realmB.id }));

        userBId = userB.id;

        const selfPassword = 'event-references-self-pw';
        const { data: self } = await suite.client.user.create(createFakeUser({ password: selfPassword }));
        const { data: other } = await suite.client.user.create(createFakeUser());
        const { data: selfManage } = await suite.client.permission.getOne(PermissionName.USER_SELF_MANAGE);

        await suite.client.userPermission.create({ userId: self.id, permissionId: selfManage.id });

        const selfToken = await suite.client.token.createWithPassword({
            username: self.name,
            password: selfPassword,
        });

        selfUserId = self.id;
        otherUserId = other.id;
        selfUser = new HTTPClient({ baseURL: suite.baseURL });
        selfUser.setAuthorizationHeader({ type: 'Bearer', token: selfToken.access_token });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    function listBy(client: HTTPClient, refType: string, refId: string) {
        return client.event.getMany({
            filters: {
                'references.refType': refType,
                'references.refId': refId,
            },
        });
    }

    it('lists a role assignment under the user and the role', async () => {
        for (const [refType, refId] of [[EntityType.USER, userId], [EntityType.ROLE, roleId]]) {
            const { data } = await listBy(suite.client, refType, refId);

            expect(data.some((event) => event.refType === EntityType.USER_ROLE &&
                event.refId === userRoleId &&
                event.name === EventName.CREATED)).toBe(true);
        }
    });

    it('lists a removal too', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());
        const { data: userRole } = await suite.client.userRole.create({ userId: user.id, roleId });

        await suite.client.userRole.delete(userRole.id);

        const { data } = await listBy(suite.client, EntityType.USER, user.id);

        expect(data.some((event) => event.refType === EntityType.USER_ROLE &&
            event.refId === userRole.id &&
            event.name === EventName.DELETED)).toBe(true);
    });

    it('needs both keys to match one reference', async () => {
        const { data } = await listBy(suite.client, EntityType.ROLE, userId);

        expect(data.filter((event) => event.refType === EntityType.USER_ROLE)).toHaveLength(0);
    });

    it('does not widen the read scope', async () => {
        const control = await listBy(suite.client, EntityType.USER, userId);

        expect(control.data.length).toBeGreaterThan(0);

        const { data } = await listBy(realmAdminB, EntityType.USER, userId);

        expect(data).toHaveLength(0);
    });

    it('lets a realm_admin list the events of a user of its own realm', async () => {
        const { data } = await listBy(realmAdminB, EntityType.USER, userBId);

        expect(data.some((event) => event.refType === EntityType.USER && event.refId === userBId)).toBe(true);
    });

    it('includes the references of each event without changing the count', async () => {
        const filters = {
            'references.refType': EntityType.USER,
            'references.refId': userId,
        };
        const plain = await suite.client.event.getMany({ filters });
        const included = await suite.client.event.getMany({ filters, relations: ['references'] });

        expect(included.data.length).toEqual(plain.data.length);
        expect(included.meta.total).toEqual(plain.meta.total);

        const assignment = included.data.find((event) => event.refId === userRoleId);

        expect(assignment).toBeDefined();
        expect(assignment!.references).toEqual(expect.arrayContaining([
            expect.objectContaining({
                eventId: assignment!.id,
                refType: EntityType.USER,
                refId: userId,
            }),
            expect.objectContaining({
                eventId: assignment!.id,
                refType: EntityType.ROLE,
                refId: roleId,
            }),
        ]));
    });

    it('answers the stats read from raw rows within the horizon, narrowed by a references filter', async () => {
        const { data: user } = await suite.client.user.create(createFakeUser());

        await suite.client.userRole.create({ userId: user.id, roleId });

        const lower = gte('createdAt', new Date(Date.now() - 3_600_000).toISOString());
        const read = async (...conditions: ICondition[]) => {
            const { data } = await suite.client.event.getStats({
                filters: conditions.length > 0 ? and(lower, ...conditions) : lower,
                groups: [{ name: 'bucket', params: ['createdAt', 'hour'] }, 'name'],
                aggregates: ['count'],
            });

            return data
                .filter((row) => row.name === EventName.CREATED)
                .reduce((sum, row) => sum + row.count, 0);
        };

        const narrowed = await read(
            eq('references.refType' as keyof Event & string, EntityType.USER),
            eq('references.refId' as keyof Event & string, user.id),
        );

        // the user row and the user-role row, nothing else
        expect(narrowed).toEqual(2);
        expect(await read()).toBeGreaterThan(narrowed);
    });

    it('limits a reader without EVENT_READ to its own events', async () => {
        await selfUser.user.update(selfUserId, { displayName: 'event-references-self' });

        const own = await listBy(selfUser, EntityType.USER, selfUserId);

        expect(own.data.length).toBeGreaterThan(0);
        expect(own.data.every((event) => event.actorId === selfUserId)).toBe(true);

        const foreign = await listBy(selfUser, EntityType.USER, otherUserId);

        expect(foreign.data).toHaveLength(0);
    });

    it('strips a sort on the references relation and keeps the default order', async () => {
        const headers = { Authorization: `Basic ${Buffer.from('admin:start123').toBase64()}` };
        const read = async (query: string) => {
            const response = await httpRequest(suite, 'GET', `/events?${query}`, { headers });

            expect(response.status).toBe(200);

            const body = await response.json() as { data: { id: string }[] };

            return body.data.map((event) => event.id);
        };

        for (const include of ['', '&include=references']) {
            const baseline = await read(include.slice(1));

            expect(baseline.length).toBeGreaterThan(1);
            expect(await read(`sort=references.refType${include}`)).toEqual(baseline);
        }
    });

    describe('sign-ins and owned definitions', () => {
        const secret = 'event-references-client-secret';
        const password = 'event-references-login-pw';

        async function createConfidentialClient() {
            const { data } = await suite.client.client.create({
                ...createFakeClient(),
                active: true,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
                secret,
                secretHashed: false,
                secretEncrypted: false,
            });

            return data;
        }

        it('lists a client-owned role under its owner client', async () => {
            const client = await createConfidentialClient();
            const { data: role } = await suite.client.role.create({
                name: 'event-references-owned-role',
                clientId: client.id,
            });

            const { data } = await listBy(suite.client, EntityType.CLIENT, client.id);

            expect(data.some((event) => event.refType === EntityType.ROLE &&
                event.refId === role.id &&
                event.name === EventName.CREATED)).toBe(true);
        });

        it('lists a password login under the client it went through', async () => {
            const client = await createConfidentialClient();
            const { data: user } = await suite.client.user.create(createFakeUser({ password }));

            await suite.client.token.createWithPassword({
                username: user.name,
                password,
                client_id: client.id,
                client_secret: secret,
            });

            const { data } = await listBy(suite.client, EntityType.CLIENT, client.id);

            expect(data.some((event) => event.name === EventName.LOGIN && event.actorId === user.id)).toBe(true);
        });

        it('lists a failed password login under the user it targeted', async () => {
            const { data: user } = await suite.client.user.create(createFakeUser({ password }));

            await expect(suite.client.token.createWithPassword({
                username: user.name,
                password: 'not-the-password',
            })).rejects.toBeDefined();

            const { data } = await listBy(suite.client, EntityType.USER, user.id);
            const failed = data.filter((event) => event.name === EventName.LOGIN_FAILED);

            expect(failed).toHaveLength(1);
            expect(failed[0].actorId).toBeNull();
            expect(failed[0].actorName).toEqual(user.name);
        });
    });
});
