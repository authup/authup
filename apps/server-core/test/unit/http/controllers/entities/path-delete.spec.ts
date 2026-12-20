/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Path, Realm } from '@authup/core-kit';
import { PATH_MAX_DEPTH } from '@authup/core-kit';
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
    createFakeUser,
    expectClientError,
} from '../../../../utils/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

type OccupantIds = Partial<Record<'user' | 'client' | 'role' | 'permission' | 'policy', { id: string }>>;

/**
 * Left to the database cascades, a delete reaching filed users and clients
 * through a folder chain exceeds mysql's limits (15 cascade levels, and from
 * MySQL 9 30 tables per statement): a realm holding a user three folders deep
 * could not be deleted. These run on every dialect; mysql is where they bite.
 */
describe('http/controllers/path (delete)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const createChain = async (realm: Realm) : Promise<Path[]> => {
        const chain : Path[] = [];

        for (let i = 0; i < PATH_MAX_DEPTH; i++) {
            const { data } = await suite.client.path.create({
                name: `level${i + 1}`,
                realmId: realm.id,
                ...(chain.length > 0 ? { parentId: chain[chain.length - 1].id } : {}),
            } as any);

            chain.push(data);
        }

        return chain;
    };

    const fileOccupants = async (realm: Realm, path: Path) => {
        const { data: user } = await suite.client.user.create({
            ...createFakeUser({ realmId: realm.id }),
            pathId: path.id,
        });

        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            realmId: realm.id,
            pathId: path.id,
        });

        return { user, client };
    };

    const fileDefinitions = async (realmId: string | null, path: Path) => {
        const data = { realmId, pathId: path.id };

        const { data: role } = await suite.client.role.create({ ...createFakeRole(), ...data });
        const { data: permission } = await suite.client.permission.create({ ...createFakePermission(), ...data });
        const { data: policy } = await suite.client.policy.create({ ...createFakeTimePolicy(), ...data });

        return {
            role,
            permission,
            policy,
        };
    };

    const readPathIds = async (occupants: OccupantIds) => {
        const rows = await Promise.all(
            (Object.keys(occupants) as (keyof OccupantIds)[])
                .map((type) => suite.client[type].getOne(occupants[type]!.id)),
        );

        return rows.map(({ data }) => data.pathId);
    };

    it('should delete the root of a full-depth chain with occupants filed at the bottom', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const chain = await createChain(realm);
        const { user, client } = await fileOccupants(realm, chain[chain.length - 1]);

        await suite.client.path.delete(chain[0].id);

        await expectClientError(
            () => suite.client.path.getOne(chain[chain.length - 1].id),
            { status: 404 },
        );

        const { data: userReread } = await suite.client.user.getOne(user.id);

        expect(userReread.pathId).toBeNull();

        const { data: clientReread } = await suite.client.client.getOne(client.id);

        expect(clientReread.pathId).toBeNull();
    });

    it('should delete a folder in the middle and keep its ancestors', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const chain = await createChain(realm);
        const { user } = await fileOccupants(realm, chain[4]);

        await suite.client.path.delete(chain[3].id);

        const { data: parent } = await suite.client.path.getOne(chain[2].id);

        expect(parent.id).toEqual(chain[2].id);

        await expectClientError(
            () => suite.client.path.getOne(chain[3].id),
            { status: 404 },
        );

        const { data: userReread } = await suite.client.user.getOne(user.id);

        expect(userReread.pathId).toBeNull();
    });

    // Provisioning three realms plus their occupants and Redis-backed reads can exceed the default 5s in CI.
    it('should delete a global folder, unfile its occupants in every realm and keep a realm folder of the same path', async () => {
        const { data: globalRoot } = await suite.client.path.create({ name: 'global-delete' });
        const { data: globalChild } = await suite.client.path.create({
            name: 'child',
            parentId: globalRoot.id,
        });

        expect(globalRoot.realmId).toBeNull();
        expect(globalChild.realmId).toBeNull();

        const occupants : OccupantIds[] = [await fileDefinitions(null, globalChild)];

        for (let i = 0; i < 2; i++) {
            const { data: realm } = await suite.client.realm.create(createFakeRealm());

            occupants.push({
                ...await fileOccupants(realm, globalChild),
                ...await fileDefinitions(realm.id, globalChild),
            });
        }

        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: realmRoot } = await suite.client.path.create({
            name: 'global-delete',
            realmId: realm.id,
        });
        const { data: realmChild } = await suite.client.path.create({
            name: 'child',
            parentId: realmRoot.id,
            realmId: realm.id,
        });
        const realmOccupants = {
            ...await fileOccupants(realm, realmChild),
            ...await fileDefinitions(realm.id, realmChild),
        };

        await suite.client.path.delete(globalRoot.id);

        await expectClientError(
            () => suite.client.path.getOne(globalChild.id),
            { status: 404 },
        );

        for (const item of occupants) {
            expect((await readPathIds(item)).every((pathId) => pathId === null)).toBe(true);
        }

        expect((await suite.client.path.getOne(realmChild.id)).data.path).toEqual('global-delete/child');
        expect((await readPathIds(realmOccupants)).every((pathId) => pathId === realmChild.id)).toBe(true);
    }, 30_000);

    it('should keep global folders when a realm is deleted', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: realmFolder } = await suite.client.path.create({
            name: 'global-kept',
            realmId: realm.id,
        });
        const { data: globalFolder } = await suite.client.path.create({ name: 'global-kept' });

        expect(globalFolder.realmId).toBeNull();

        await suite.client.realm.delete(realm.id);

        await expectClientError(
            () => suite.client.path.getOne(realmFolder.id),
            { status: 404 },
        );
        expect((await suite.client.path.getOne(globalFolder.id)).data.id).toEqual(globalFolder.id);

        await suite.client.path.delete(globalFolder.id);
    });

    it('should delete a realm holding a full-depth chain with filed occupants', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const chain = await createChain(realm);

        await fileOccupants(realm, chain[2]);

        const { user } = await fileOccupants(realm, chain[chain.length - 1]);

        await suite.client.realm.delete(realm.id);

        await expectClientError(
            () => suite.client.realm.getOne(realm.id),
            { status: 404 },
        );

        await expectClientError(
            () => suite.client.user.getOne(user.id),
            { status: 404 },
        );

        const { meta } = await suite.client.path.getMany({ filters: { realmId: realm.id } });

        expect(meta.total).toEqual(0);
    });
});
