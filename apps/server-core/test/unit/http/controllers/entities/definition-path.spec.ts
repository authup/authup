/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { Path, Realm, Role } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import { Client as HTTPClient } from '@authup/core-http-kit';
import type { IClient } from '@authup/core-http-kit';
import { eq } from '@rapiq/core';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { PolicyAttributeEntity } from '../../../../../src/adapters/database/domains/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import {
    createFakePermission,
    createFakeRealm,
    createFakeRole,
    createFakeUser,
    expectClientError,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

type Definition = Pick<Role, 'id' | 'pathId' | 'path'>;

/**
 * What the role, permission and policy apis share, so one block covers them.
 */
type DefinitionAPI = {
    create(data: Record<string, any>): Promise<{ data: Definition }>,
    update(id: string, data: Record<string, any>): Promise<{ data: Definition }>,
    getOne(id: string): Promise<{ data: Definition }>,
    getMany(query: Record<string, any>): Promise<{ data: Definition[] }>,
};

function pickDefinitionAPI(client: IClient, type: 'role' | 'permission' | 'policy'): DefinitionAPI {
    return client[type];
}

describe('roles, permissions and policies in folders', () => {
    const suite = createTestApplication();

    let realm: Realm;
    let realmFolder: Path;
    let globalFolder: Path;
    let foreignFolder: Path;

    // holds the read permissions of the three entity types and no PATH_READ
    let reader: HTTPClient;

    beforeAll(async () => {
        await suite.setup();

        realm = (await suite.client.realm.create(createFakeRealm())).data;

        const { data: otherRealm } = await suite.client.realm.create(createFakeRealm());

        realmFolder = (await suite.client.path.create({ name: 'forum', realmId: realm.id })).data;
        globalFolder = (await suite.client.path.create({ name: 'definition-forum' })).data;
        foreignFolder = (await suite.client.path.create({ name: 'forum', realmId: otherRealm.id })).data;

        const password = 'definition-path-reader-pw';
        const { data: user } = await suite.client.user.create(createFakeUser({ realmId: realm.id, password }));

        for (const name of [PermissionName.ROLE_READ, PermissionName.PERMISSION_READ]) {
            const { data: permission } = await suite.client.permission.getOne(name);

            await suite.client.userPermission.create({ userId: user.id, permissionId: permission.id });
        }

        const token = await suite.client.token.createWithPassword({
            username: user.name,
            password,
            realm_id: realm.id,
        });

        reader = new HTTPClient({ baseURL: suite.baseURL });
        reader.setAuthorizationHeader({ type: 'Bearer', token: token.access_token });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const cases = [
        { type: 'role' as const, build: () => createFakeRole() },
        { type: 'permission' as const, build: () => createFakePermission() },
        { type: 'policy' as const, build: () => createFakeTimePolicy() },
    ];

    describe.each(cases)('$type', ({ type, build }) => {
        const create = async (data: { realmId: string | null, pathId?: string }) => {
            const { data: entity } = await pickDefinitionAPI(suite.client, type).create({ ...build(), ...data });

            return entity;
        };

        it('should list the rows of a folder and join it for a reader without PATH_READ', async () => {
            const filed = await create({ realmId: realm.id, pathId: realmFolder.id });

            await create({ realmId: realm.id });

            expect(filed.pathId).toEqual(realmFolder.id);

            for (const client of [suite.client, reader]) {
                const { data } = await pickDefinitionAPI(client, type).getMany({
                    filters: eq('pathId', realmFolder.id),
                    relations: ['path'],
                });

                expect(data.map((entity) => entity.id)).toEqual([filed.id]);
                expect(data[0]!.pathId).toEqual(realmFolder.id);
                expect(data[0]!.path?.path).toEqual('forum');
            }

            await expectClientError(() => reader.path.getMany(), { status: 403 });
        });

        it('should move a row between folders and take it out again', async () => {
            const entity = await create({ realmId: realm.id });

            expect(entity.pathId ?? null).toBeNull();

            for (const pathId of [realmFolder.id, globalFolder.id, null]) {
                await pickDefinitionAPI(suite.client, type).update(entity.id, { pathId });

                expect((await pickDefinitionAPI(suite.client, type).getOne(entity.id)).data.pathId).toEqual(pathId);
            }
        });

        it('should refuse a folder of another realm and a realm folder for a global row', async () => {
            await expectClientError(
                () => create({ realmId: realm.id, pathId: foreignFolder.id }),
                { status: 400 },
            );
            await expectClientError(
                () => create({ realmId: null, pathId: realmFolder.id }),
                { status: 400 },
            );

            const global = await create({ realmId: null, pathId: globalFolder.id });

            expect(global.pathId).toEqual(globalFolder.id);
        });
    });

    it('should keep the options of a refiled policy and store none for the folder', async () => {
        const { data: policy } = await suite.client.policy.create({
            ...createFakeTimePolicy(),
            realmId: realm.id,
        });

        await suite.client.policy.update(policy.id, { pathId: realmFolder.id });

        const { data: reread } = await suite.client.policy.getOne(policy.id);

        expect(reread).toMatchObject({
            pathId: realmFolder.id,
            start: '08:00:00',
            end: '16:00:00',
        });

        const rows = await suite.dataSource.getRepository(PolicyAttributeEntity).findBy({ policyId: policy.id });

        expect(rows.map((row) => row.name).toSorted()).toEqual(['end', 'start']);
    });

    it('should file a nested policy child and refuse one naming a foreign folder', async () => {
        const build = (pathId: string) => ({
            name: `tree-${pathId}`,
            type: BuiltInPolicyType.COMPOSITE,
            realmId: realm.id,
            children: [{
                ...createFakeTimePolicy(),
                realmId: realm.id,
                pathId,
            }],
        });

        await expectClientError(
            () => suite.client.policy.create(build(foreignFolder.id)),
            { status: 400 },
        );

        const { data: parent } = await suite.client.policy.create(build(realmFolder.id));
        const { data: children } = await suite.client.policy.getMany({ filters: eq('parentId', parent.id) });

        expect(parent.pathId ?? null).toBeNull();
        expect(children.map((child) => child.pathId)).toEqual([realmFolder.id]);
    });

    it('should keep the realm and the type of a child nested in an update', async () => {
        const { data: composite } = await suite.client.policy.create({
            ...createFakeTimePolicy(),
            type: BuiltInPolicyType.COMPOSITE,
            realmId: realm.id,
        });
        const child = createFakeTimePolicy();

        await suite.client.policy.update(composite.id, {
            children: [{
                ...child,
                realmId: realm.id,
                pathId: realmFolder.id,
            }],
        } as Record<string, any>);

        const { data: [stored] } = await suite.client.policy.getMany({ filters: eq('parentId', composite.id) });

        expect(stored).toMatchObject({
            name: child.name,
            type: child.type,
            realmId: realm.id,
            pathId: realmFolder.id,
        });
    });

    it('should leave the folder out of the authorization catalog', async () => {
        const { data: permission } = await suite.client.permission.create({
            ...createFakePermission(),
            realmId: realm.id,
            pathId: realmFolder.id,
        });
        const { data: policy } = await suite.client.policy.create({
            ...createFakeTimePolicy(),
            realmId: realm.id,
            pathId: realmFolder.id,
        });

        await suite.client.permissionPolicy.create({ permissionId: permission.id, policyId: policy.id });

        const catalog = await suite.client.authorization.get();
        const entry = catalog.permissions.find((item) => item.name === permission.name);

        expect(entry!.policies).toContain(policy.id);
        expect(catalog.policies[policy.id]).toMatchObject({ type: BuiltInPolicyType.TIME });

        for (const item of [entry, catalog.policies[policy.id]]) {
            expect(item).not.toHaveProperty('pathId');
            expect(item).not.toHaveProperty('path');
        }
    });
});
