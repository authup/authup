/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ErrorCode } from '@authup/errors';
import { PermissionName } from '@authup/core-kit';
import { Client as HTTPClient } from '@authup/core-http-kit';
import { and, contains, eq } from '@rapiq/core';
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
    createFakeOAuth2IdentityProvider,
    createFakePermission,
    createFakeRole,
    createFakeScope,
    createFakeUser,
    expectClientError,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

describe('http/controllers (junction relation query)', () => {
    const suite = createTestApplication();

    let userId: string;
    let reader: HTTPClient;

    beforeAll(async () => {
        await suite.setup();

        const { data: user } = await suite.client.user.create(createFakeUser());

        userId = user.id;

        for (const name of ['junction-rel-c-role', 'junction-rel-a-role', 'junction-rel-b-role']) {
            const { data: role } = await suite.client.role.create(createFakeRole({ name }));

            await suite.client.userRole.create({ userId, roleId: role.id });
        }

        const secret = 'junction-relation-secret';
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const { data: permission } = await suite.client.permission.getOne(PermissionName.USER_ROLE_READ);

        await suite.client.clientPermission.create({
            clientId: client.id,
            permissionId: permission.id,
        });

        const token = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
        });

        reader = new HTTPClient({ baseURL: suite.baseURL });
        reader.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });
    }, 60_000);

    afterAll(async () => {
        await suite.teardown();
    });

    it('sorts a user\'s roles by role name', async () => {
        const response = await suite.client.userRole.getMany({
            filters: { userId },
            relations: ['role'],
            sorts: ['role.name'],
        });

        expect(response.data.map((row) => row.role?.name)).toEqual(['junction-rel-a-role', 'junction-rel-b-role', 'junction-rel-c-role']);
        expect(response.meta.total).toEqual(3);
    });

    it('filters a user\'s roles by role name', async () => {
        const response = await suite.client.userRole.getMany({
            filters: and(eq('userId', userId), contains('role.name', 'junction-rel-b-')),
            relations: ['role'],
        });

        expect(response.data.map((row) => row.role?.name)).toEqual(['junction-rel-b-role']);
        expect(response.meta.total).toEqual(1);
    });

    it('refuses a key the role schema does not allow', async () => {
        await expectClientError(
            () => suite.client.userRole.getMany({ filters: and(eq('userId', userId), eq('role.description', 'x')) }),
            { status: 400, code: ErrorCode.BAD_REQUEST },
        );
    });

    it('does not filter by role name without role read access', async () => {
        const response = await reader.userRole.getMany({ filters: and(eq('userId', userId), contains('role.name', 'junction-rel-b-')) });

        expect(response.data.length).toEqual(3);
        expect(response.meta.total).toEqual(3);
        expect(response.data.every((row) => row.userId === userId)).toBe(true);
    });

    it('keeps the total correct when sorting by role name with a page limit', async () => {
        const response = await suite.client.userRole.getMany({
            filters: { userId },
            relations: ['role'],
            sorts: ['-role.name'],
            pagination: { limit: 2 },
        });

        expect(response.data.map((row) => row.role?.name)).toEqual(['junction-rel-c-role', 'junction-rel-b-role']);
        expect(response.meta.total).toEqual(3);
    });

    type Condition = ReturnType<typeof and> | ReturnType<typeof eq>;

    type Case = {
        /** The junction, plus `:by<Owner>` for the direction the other side lists. */
        junction: string,
        relation: string,
        ownerKey: string,
        extraRows?: number,
        create: (ownerId: string, targetId: string) => Promise<unknown>,
        read: (filters: Condition, sorted: boolean) => Promise<{ data: unknown[], meta: { total: number } }>,
        owner: () => Promise<string>,
        target: (name: string) => Promise<string>,
    };

    const rowName = (row: unknown, relation: string): string | undefined => {
        if (typeof row !== 'object' || row === null) {
            return undefined;
        }

        const related: unknown = (row as Record<string, unknown>)[relation];

        if (typeof related !== 'object' || related === null) {
            return undefined;
        }

        const { name } = related as Record<string, unknown>;

        return typeof name === 'string' ? name : undefined;
    };

    const user = async () => (await suite.client.user.create(createFakeUser())).data.id;
    const client = async () => (await suite.client.client.create(createFakeClient())).data.id;
    const role = async () => (await suite.client.role.create(createFakeRole())).data.id;
    const permission = async () => (await suite.client.permission.create(createFakePermission())).data.id;
    const provider = async () => (await suite.client.identityProvider.create(createFakeOAuth2IdentityProvider())).data.id;
    const targetRole = async (name: string) => (await suite.client.role.create(createFakeRole({ name }))).data.id;
    const targetPermission = async (name: string) => (await suite.client.permission.create(createFakePermission({ name }))).data.id;
    const targetScope = async (name: string) => (await suite.client.scope.create(createFakeScope({ name }))).data.id;
    const targetPolicy = async (name: string) => (await suite.client.policy.create(createFakeTimePolicy({ name }))).data.id;
    const targetUser = async (name: string) => (await suite.client.user.create(createFakeUser({ name }))).data.id;
    const targetClient = async (name: string) => (await suite.client.client.create(createFakeClient({ name }))).data.id;
    const scope = async () => (await suite.client.scope.create(createFakeScope())).data.id;

    const cases: Case[] = [
        {
            junction: 'userRole',
            relation: 'role',
            ownerKey: 'userId',
            create: (ownerId, targetId) => suite.client.userRole.create({ userId: ownerId, roleId: targetId }),
            read: (filters, sorted) => suite.client.userRole.getMany({
                filters,
                relations: ['role'],
                ...(sorted ? { sorts: ['role.name'] } : {}),
            }),
            owner: user,
            target: targetRole,
        },
        {
            junction: 'userPermission',
            relation: 'permission',
            ownerKey: 'userId',
            create: (ownerId, targetId) => suite.client.userPermission.create({ userId: ownerId, permissionId: targetId }),
            read: (filters, sorted) => suite.client.userPermission.getMany({
                filters,
                relations: ['permission'],
                ...(sorted ? { sorts: ['permission.name'] } : {}),
            }),
            owner: user,
            target: targetPermission,
        },
        {
            junction: 'clientRole',
            relation: 'role',
            ownerKey: 'clientId',
            create: (ownerId, targetId) => suite.client.clientRole.create({ clientId: ownerId, roleId: targetId }),
            read: (filters, sorted) => suite.client.clientRole.getMany({
                filters,
                relations: ['role'],
                ...(sorted ? { sorts: ['role.name'] } : {}),
            }),
            owner: client,
            target: targetRole,
        },
        {
            junction: 'clientPermission',
            relation: 'permission',
            ownerKey: 'clientId',
            create: (ownerId, targetId) => suite.client.clientPermission.create({ clientId: ownerId, permissionId: targetId }),
            read: (filters, sorted) => suite.client.clientPermission.getMany({
                filters,
                relations: ['permission'],
                ...(sorted ? { sorts: ['permission.name'] } : {}),
            }),
            owner: client,
            target: targetPermission,
        },
        {
            junction: 'clientScope',
            relation: 'scope',
            ownerKey: 'clientId',
            create: (ownerId, targetId) => suite.client.clientScope.create({ clientId: ownerId, scopeId: targetId }),
            read: (filters, sorted) => suite.client.clientScope.getMany({
                filters,
                relations: ['scope'],
                ...(sorted ? { sorts: ['scope.name'] } : {}),
            }),
            owner: client,
            target: targetScope,
        },
        {
            junction: 'rolePermission',
            relation: 'permission',
            ownerKey: 'roleId',
            create: (ownerId, targetId) => suite.client.rolePermission.create({ roleId: ownerId, permissionId: targetId }),
            read: (filters, sorted) => suite.client.rolePermission.getMany({
                filters,
                relations: ['permission'],
                ...(sorted ? { sorts: ['permission.name'] } : {}),
            }),
            owner: role,
            target: targetPermission,
        },
        {
            junction: 'permissionPolicy',
            relation: 'policy',
            ownerKey: 'permissionId',
            extraRows: 1,
            create: (ownerId, targetId) => suite.client.permissionPolicy.create({ permissionId: ownerId, policyId: targetId }),
            read: (filters, sorted) => suite.client.permissionPolicy.getMany({
                filters,
                relations: ['policy'],
                ...(sorted ? { sorts: ['policy.name'] } : {}),
            }),
            owner: permission,
            target: targetPolicy,
        },
        {
            junction: 'identityProviderRoleMapping',
            relation: 'role',
            ownerKey: 'providerId',
            create: (ownerId, targetId) => suite.client.identityProviderRoleMapping.create({ providerId: ownerId, roleId: targetId }),
            read: (filters, sorted) => suite.client.identityProviderRoleMapping.getMany({
                filters,
                relations: ['role'],
                ...(sorted ? { sorts: ['role.name'] } : {}),
            }),
            owner: provider,
            target: targetRole,
        },
        // The reverse directions: the other side lists its assignments.
        {
            junction: 'userRole:byRole',
            relation: 'user',
            ownerKey: 'roleId',
            create: (ownerId, targetId) => suite.client.userRole.create({ roleId: ownerId, userId: targetId }),
            read: (filters, sorted) => suite.client.userRole.getMany({
                filters,
                relations: ['user'],
                // the nested form: the dotted key outgrows the depth of the sort type
                ...(sorted ? { sorts: { user: { name: 'ASC' } } } : {}),
            }),
            owner: role,
            target: targetUser,
        },
        {
            junction: 'clientRole:byRole',
            relation: 'client',
            ownerKey: 'roleId',
            create: (ownerId, targetId) => suite.client.clientRole.create({ roleId: ownerId, clientId: targetId }),
            read: (filters, sorted) => suite.client.clientRole.getMany({
                filters,
                relations: ['client'],
                ...(sorted ? { sorts: ['client.name'] } : {}),
            }),
            owner: role,
            target: targetClient,
        },
        {
            junction: 'rolePermission:byPermission',
            relation: 'role',
            ownerKey: 'permissionId',
            // a created permission is assigned to the global admin role as well
            extraRows: 1,
            create: (ownerId, targetId) => suite.client.rolePermission.create({ permissionId: ownerId, roleId: targetId }),
            read: (filters, sorted) => suite.client.rolePermission.getMany({
                filters,
                relations: ['role'],
                ...(sorted ? { sorts: ['role.name'] } : {}),
            }),
            owner: permission,
            target: targetRole,
        },
        {
            junction: 'userPermission:byPermission',
            relation: 'user',
            ownerKey: 'permissionId',
            create: (ownerId, targetId) => suite.client.userPermission.create({ permissionId: ownerId, userId: targetId }),
            read: (filters, sorted) => suite.client.userPermission.getMany({
                filters,
                relations: ['user'],
                // the nested form: the dotted key outgrows the depth of the sort type
                ...(sorted ? { sorts: { user: { name: 'ASC' } } } : {}),
            }),
            owner: permission,
            target: targetUser,
        },
        {
            junction: 'clientPermission:byPermission',
            relation: 'client',
            ownerKey: 'permissionId',
            create: (ownerId, targetId) => suite.client.clientPermission.create({ permissionId: ownerId, clientId: targetId }),
            read: (filters, sorted) => suite.client.clientPermission.getMany({
                filters,
                relations: ['client'],
                ...(sorted ? { sorts: ['client.name'] } : {}),
            }),
            owner: permission,
            target: targetClient,
        },
        {
            junction: 'clientScope:byScope',
            relation: 'client',
            ownerKey: 'scopeId',
            create: (ownerId, targetId) => suite.client.clientScope.create({ scopeId: ownerId, clientId: targetId }),
            read: (filters, sorted) => suite.client.clientScope.getMany({
                filters,
                relations: ['client'],
                ...(sorted ? { sorts: ['client.name'] } : {}),
            }),
            owner: scope,
            target: targetClient,
        },
    ];

    describe.each(cases)('$junction', (item) => {
        const prefix = `${item.junction.toLowerCase().replace(':', '-')}-`;
        let ownerId: string;

        beforeAll(async () => {
            ownerId = await item.owner();

            for (const name of ['c-rel', 'a-rel', 'b-rel']) {
                const targetId = await item.target(`${prefix}${name}`);

                await item.create(ownerId, targetId);
            }
        }, 60_000);

        it(`sorts by ${item.relation}.name`, async () => {
            const response = await item.read(eq(item.ownerKey, ownerId), true);

            for (const row of response.data) {
                expect(rowName(row, item.relation)).toBeDefined();
            }

            const names = response.data
                .map((row) => rowName(row, item.relation) as string)
                .filter((name) => name.startsWith(prefix));

            expect(names).toEqual(['a-rel', 'b-rel', 'c-rel'].map((name) => `${prefix}${name}`));
            expect(response.meta.total).toEqual(3 + (item.extraRows ?? 0));
        });

        it(`filters by ${item.relation}.name`, async () => {
            const response = await item.read(and(eq(item.ownerKey, ownerId), contains(`${item.relation}.name`, 'b-')), false);

            expect(response.data.map((row) => rowName(row, item.relation))).toEqual([`${prefix}b-rel`]);
            expect(response.meta.total).toEqual(1);
        });
    });
});
