/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType } from '@authup/access';
import type { IdentityProvider, Policy, Realm } from '@authup/core-kit';
import { EntityType, IdentityProviderProtocol } from '@authup/core-kit';
import { isEntityConflictError } from 'repoly';
import { In } from 'typeorm';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    ClientEntity,
    IdentityProviderAttributeEntity,
    IdentityProviderEntity,
    PathEntity,
    PolicyEntity,
    RealmEntity,
    RoleEntity,
    UserAttributeEntity,
    UserEntity,
    UserRoleEntity,
} from '../../../../../src/adapters/database/domains/index.ts';
import { PolicyRepository } from '../../../../../src/app/modules/database/repositories/policy/index.ts';
import { decodeQuery } from '../../../../../src/core/query/index.ts';
import { DatabaseInjectionKey } from '../../../../../src/app/modules/database/constants.ts';
import {
    IdentityProviderRepositoryAdapter,
    PolicyRepositoryAdapter,
    RealmRepositoryAdapter,
    RoleRepositoryAdapter,
    UserAttributeRepositoryAdapter,
    UserRepositoryAdapter,
    UserRoleRepositoryAdapter,
} from '../../../../../src/app/modules/database/repositories/index.ts';
import { createTestDatabaseApplication } from '../../../../app/index.ts';
import { createFakeRealmCipher } from '../../../core/helpers/realm-cipher.ts';

describe('app/modules/database/repositories/entity', () => {
    const suite = createTestDatabaseApplication();

    let realm : Realm;
    let policies : PolicyRepositoryAdapter;

    let roles : RoleRepositoryAdapter;
    let users : UserRepositoryAdapter;
    let userRoles : UserRoleRepositoryAdapter;
    let userAttributes : UserAttributeRepositoryAdapter;

    const created : { target: any, id: string }[] = [];

    beforeAll(async () => {
        await suite.setup();

        const { dataSource } = suite;

        const queryCache = suite.container.resolve(DatabaseInjectionKey.QueryCache);

        realm = (await dataSource.getRepository(RealmEntity).findOneBy({ name: 'master' }))!;

        roles = new RoleRepositoryAdapter({
            repository: dataSource.getRepository(RoleEntity),
            realmRepository: dataSource.getRepository(RealmEntity),
        }, queryCache);
        policies = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(dataSource),
            realmRepository: dataSource.getRepository(RealmEntity),
        });
        users = new UserRepositoryAdapter({
            repository: dataSource.getRepository(UserEntity),
            realmRepository: dataSource.getRepository(RealmEntity),
        }, queryCache);
        userRoles = new UserRoleRepositoryAdapter(dataSource.getRepository(UserRoleEntity));
        userAttributes = new UserAttributeRepositoryAdapter(dataSource.getRepository(UserAttributeEntity));
    });

    afterAll(async () => {
        for (const entry of created.reverse()) {
            await suite.dataSource.getRepository(entry.target).delete({ id: entry.id });
        }

        await suite.teardown();
    });

    async function createRole() {
        const role = await roles.save(roles.create({ name: `role-${randomUUID()}`, realmId: realm.id }));

        created.push({ target: RoleEntity, id: role.id });

        return role;
    }

    async function createUser() {
        const name = `user-${randomUUID()}`;
        const user = await users.save(users.create({
            name,
            email: `${name}@example.com`,
            realmId: realm.id,
        }));

        created.push({ target: UserEntity, id: user.id });

        return user;
    }

    describe('lookups', () => {
        it('should find a row by id, by name and by name within a realm', async () => {
            const role = await createRole();

            expect((await roles.findOneByIdOrName(role.id))?.id).toEqual(role.id);
            expect((await roles.findOneByIdOrName(role.name))?.id).toEqual(role.id);
            expect((await roles.findOneByIdOrName(role.name, { scope: { realmId: realm.id } }))?.id).toEqual(role.id);
            expect((await roles.findOneByIdOrName(role.name, { scope: { realmId: realm.name } }))?.id).toEqual(role.id);
        });

        it('should fall back to a uuid-shaped name when no row has that id', async () => {
            for (const name of [randomUUID(), '019b0000-0000-7000-8000-00000000000a']) {
                const role = await roles.save(roles.create({ name, realmId: realm.id }));

                created.push({ target: RoleEntity, id: role.id });

                expect((await roles.findOneByIdOrName(name))?.id).toEqual(role.id);
                expect((await roles.findOneByIdOrName(name, { scope: { realmId: realm.id } }))?.id).toEqual(role.id);
                await expect(roles.findOneById(name)).resolves.toBeNull();
            }
        });

        it('should let an id match win over a name match', async () => {
            const byId = await createRole();
            const byName = await roles.save(roles.create({ name: byId.id, realmId: realm.id }));

            created.push({ target: RoleEntity, id: byName.id });

            expect((await roles.findOneByIdOrName(byId.id))?.id).toEqual(byId.id);
            expect((await roles.findOneByIdOrName(byId.id, { scope: { realmId: realm.id } }))?.id).toEqual(byId.id);
        });

        it('should match nothing within a realm key that resolves to no realm', async () => {
            const role = await createRole();

            await expect(roles.findOneByName(role.name, { scope: { realmId: randomUUID() } })).resolves.toBeNull();
            await expect(roles.findOneByName(role.name, { scope: { realmId: 'no-such-realm' } })).resolves.toBeNull();
        });

        it('should answer null for a non-uuid id without querying', async () => {
            await expect(roles.findOneById('not-a-uuid')).resolves.toBeNull();
            await expect(roles.findOneBy({ id: 'not-a-uuid' })).resolves.toBeNull();
        });

        it('should give an entity without names no name lookup', async () => {
            const role = await createRole();
            const user = await createUser();
            const userRole = await userRoles.save(userRoles.create({
                userId: user.id,
                userRealmId: realm.id,
                roleId: role.id,
                roleRealmId: realm.id,
            }));

            created.push({ target: UserRoleEntity, id: userRole.id });

            await expect(userRoles.findOneByName('anything')).resolves.toBeNull();
            expect((await userRoles.findOneByIdOrName(userRole.id))?.id).toEqual(userRole.id);
        });
    });

    describe('joined lists', () => {
        it('should count and page the rows, not the joined ones', async () => {
            const prefix = `joined-${randomUUID().slice(0, 8)}`;
            const names = [0, 1, 2].map((i) => `${prefix}-${i}`);

            for (const name of names) {
                const parent = await policies.save(policies.create({
                    name,
                    type: 'composite',
                    realmId: realm.id,
                    children: Array.from({ length: 2 }, (_, j) => policies.create({
                        name: `${name}-child-${j}`,
                        type: 'composite',
                        realmId: realm.id,
                    })),
                } as Partial<Policy>));

                created.push({ target: PolicyEntity, id: parent.id });
            }

            const pages = await Promise.all([0, 2].map(async (offset) => policies.findMany(await decodeQuery(
                {
                    include: ['children', 'realm'],
                    filter: { name: names },
                    sort: 'name',
                    page: { limit: 2, offset },
                },
                { schema: EntityType.POLICY },
            ))));

            expect(pages.map(({ meta }) => meta.total)).toEqual([3, 3]);
            expect(pages.map(({ data }) => data.map((row) => row.name))).toEqual([
                names.slice(0, 2),
                names.slice(2),
            ]);

            for (const row of pages.flatMap(({ data }) => data)) {
                expect(row.realm?.id).toEqual(realm.id);
                expect((row as Policy & { children: Policy[] }).children).toHaveLength(2);
            }
        });
    });

    describe('realm scope columns', () => {
        it('should keep realmId under a projection that leaves it out', async () => {
            const role = await createRole();

            const query = await decodeQuery(
                { fields: ['name'], filter: { id: role.id } },
                { schema: EntityType.ROLE },
            );
            const { data } = await roles.findMany(query);

            expect(data).toHaveLength(1);
            expect(data[0].realmId).toEqual(realm.id);
        });

        it('should keep the owner realm key of a junction and the extra columns of a user', async () => {
            const role = await createRole();
            const user = await createUser();
            const userRole = await userRoles.save(userRoles.create({
                userId: user.id,
                userRealmId: realm.id,
                roleId: role.id,
                roleRealmId: realm.id,
            }));

            created.push({ target: UserRoleEntity, id: userRole.id });

            const junction = await userRoles.findMany(await decodeQuery(
                { fields: ['roleId'], filter: { id: userRole.id } },
                { schema: EntityType.USER_ROLE },
            ));

            expect(junction.data[0].userRealmId).toEqual(realm.id);

            const self = await users.findMany(await decodeQuery(
                { fields: ['name'], filter: { id: user.id } },
                { schema: EntityType.USER },
            ));

            expect(self.data[0].id).toEqual(user.id);
            expect(self.data[0].realmId).toEqual(realm.id);
        });
    });

    describe('attribute store', () => {
        it('should load properties on every read, attributes by id or name and on request, never for a write', async () => {
            const user = await createUser();
            const rows = suite.dataSource.getRepository(UserAttributeEntity);
            const custom = await rows.save(rows.create({
                name: 'favoriteColor',
                value: 'green',
                userId: user.id,
                realmId: realm.id,
            }));
            const property = await rows.save(rows.create({
                name: 'locale',
                kind: 'internal',
                value: 'de',
                userId: user.id,
                realmId: realm.id,
            }));

            created.push({ target: UserAttributeEntity, id: custom.id });
            created.push({ target: UserAttributeEntity, id: property.id });

            const byId = await users.findOneById(user.id);
            const byName = await users.findOneByName(user.name, { scope: { realmId: realm.id } });
            const list = await users.findMany(await decodeQuery(
                { filter: { id: user.id } },
                { schema: EntityType.USER },
            ));
            const listWithAttributes = await users.findMany(await decodeQuery(
                { filter: { id: user.id }, fields: '+attributes' },
                { schema: EntityType.USER },
            ));

            expect(byId?.locale).toEqual('de');
            expect(byId?.attributes).toEqual({ favoriteColor: 'green' });
            expect(byName?.attributes).toEqual({ favoriteColor: 'green' });

            expect(list.data[0].locale).toEqual('de');
            expect(list.data[0].attributes).toBeUndefined();
            expect(listWithAttributes.data[0].attributes).toEqual({ favoriteColor: 'green' });

            const forWrite = await users.findOneBy({ id: user.id });

            expect(forWrite?.locale).toBeUndefined();
            expect(forWrite?.attributes).toBeUndefined();
        });

        it('should write properties and merge attributes on save', async () => {
            const user = await createUser();

            const saved = await users.save(Object.assign(user, {
                colorMode: 'dark',
                attributes: { team: 'a', level: 3 },
            }));

            expect(saved.colorMode).toEqual('dark');
            expect(saved.attributes).toEqual({ team: 'a', level: 3 });

            const merged = await users.save(Object.assign(await users.findOneBy({ id: user.id }) as typeof user, {
                colorMode: null,
                attributes: { team: null, region: 'eu' },
            }));

            expect(merged.colorMode).toBeUndefined();
            expect(merged.attributes).toEqual({ level: 3, region: 'eu' });

            const rows = await suite.dataSource.getRepository(UserAttributeEntity).findBy({ userId: user.id });

            created.push(...rows.map((row) => ({ target: UserAttributeEntity, id: row.id })));

            expect(rows.map((row) => [row.kind, row.name]).sort()).toEqual([
                ['custom', 'level'],
                ['custom', 'region'],
            ]);
        });
    });

    describe('removal', () => {
        it('should bring the dependents back when the row is refused', async () => {
            const policy = await policies.save(policies.create({
                name: `policy-${randomUUID()}`,
                type: BuiltInPolicyType.IDENTITY,
                realmId: realm.id,
                types: ['user'],
            } as Partial<Policy>));

            const client = await suite.dataSource.getRepository(ClientEntity).save({
                name: `client-${randomUUID()}`,
                realmId: realm.id,
                accessPolicyId: policy.id,
            });

            created.push({ target: PolicyEntity, id: policy.id }, { target: ClientEntity, id: client.id });

            await expect(policies.remove(policy)).rejects.toThrow();
            await expect(policies.findOneById(policy.id)).resolves.toMatchObject({ types: ['user'] });
        });

        it('should remove many rows with their dependents', async () => {
            const user = await createUser();
            const items = [await createRole(), await createRole()];

            await userRoles.saveMany(items.map((role) => userRoles.create({
                userId: user.id,
                userRealmId: user.realmId,
                roleId: role.id,
                roleRealmId: role.realmId,
            })));
            await roles.removeMany(items);

            await expect(userRoles.findManyBy({ userId: user.id })).resolves.toEqual([]);
            await expect(roles.findOneById(items[0].id)).resolves.toBeNull();
        });

        it('should empty the folders of every realm it removes', async () => {
            const { dataSource } = suite;
            const realms = new RealmRepositoryAdapter(
                dataSource.getRepository(RealmEntity),
                suite.container.resolve(DatabaseInjectionKey.QueryCache),
            );
            const items = await realms.saveMany(['a', 'b'].map((name) => realms.create({ name: `${name}-${randomUUID()}` })));
            const ids = items.map((item) => item.id);

            for (const { id } of items) {
                const folder = await dataSource.getRepository(PathEntity).save({
                    name: 'x',
                    path: 'x',
                    realmId: id,
                });

                await dataSource.getRepository(UserEntity).save({
                    name: `user-${id}`,
                    email: `user-${id}@example.com`,
                    realmId: id,
                    pathId: folder.id,
                });
            }

            await realms.removeMany(items);

            expect(items.map((item) => item.id)).toEqual(ids);
            await expect(realms.findOneById(ids[1])).resolves.toBeNull();
            await expect(dataSource.getRepository(PathEntity).countBy({ realmId: In(ids) })).resolves.toEqual(0);
        });
    });

    describe('identity provider secrets', () => {
        it('should be encrypted by a write of many', async () => {
            const { dataSource } = suite;
            const cipher = createFakeRealmCipher(realm.id);
            const providers = new IdentityProviderRepositoryAdapter({
                repository: dataSource.getRepository(IdentityProviderEntity),
                realmRepository: dataSource.getRepository(RealmEntity),
                cipher,
            });

            const [provider] = await providers.saveMany([providers.create({
                name: `provider-${randomUUID()}`,
                protocol: IdentityProviderProtocol.OAUTH2,
                enabled: true,
                realmId: realm.id,
                clientSecret: 'plain',
            } as Partial<IdentityProvider>)]);

            created.push({ target: IdentityProviderEntity, id: provider.id });

            const row = await dataSource.getRepository(IdentityProviderAttributeEntity)
                .findOneByOrFail({ providerId: provider.id, name: 'clientSecret' });

            expect(provider).toMatchObject({ clientSecret: 'plain' });
            expect(row.value).not.toEqual('plain');
            await expect(cipher.decrypt(row.value!, realm.id)).resolves.toEqual('plain');
        });
    });

    describe('writes', () => {
        it('should answer a duplicate key on save with a conflict', async () => {
            // a user, since its unique key holds no nullable column: a role's
            // includes `client_id`, and a unique index treats NULLs as distinct
            const user = await createUser();

            const error = await users.save(users.create({
                name: user.name,
                email: `${randomUUID()}@example.com`,
                realmId: realm.id,
            })).then(() => undefined, (e) => e);

            expect(isEntityConflictError(error)).toBeTruthy();
            expect(error.message).toEqual('The user already exists.');
        });

        it('should answer a duplicate key on a policy tree write with a conflict', async () => {
            const name = `policy-${randomUUID()}`;
            const clientRepository = suite.dataSource.getRepository(ClientEntity);
            const client = await clientRepository.save(clientRepository.create({
                name: `client-${randomUUID()}`,
                realmId: realm.id,
            }));

            created.push({ target: ClientEntity, id: client.id });

            const policy = await policies.save(policies.create({
                name,
                type: 'time',
                clientId: client.id,
                realmId: realm.id,
                start: '08:00',
                end: '16:00',
            } as Partial<Policy>));

            created.push({ target: PolicyEntity, id: policy.id });

            const error = await policies.save(policies.create({
                name,
                type: 'time',
                clientId: client.id,
                realmId: realm.id,
                start: '08:00',
                end: '16:00',
            } as Partial<Policy>)).then(() => undefined, (e) => e);

            expect(isEntityConflictError(error)).toBeTruthy();
            expect(error.message).toEqual('The policy already exists.');
        });

        it('should report a taken name through checkUniqueness', async () => {
            const role = await createRole();

            const error = await roles.checkUniqueness({ name: role.name, realmId: realm.id })
                .then(() => undefined, (e) => e);

            expect(isEntityConflictError(error)).toBeTruthy();
            expect(error.message).toEqual('The role already exists.');
            await expect(roles.checkUniqueness({ name: role.name, realmId: realm.id }, role))
                .resolves.toBeUndefined();
        });

        it('should refuse a join column that references no row', async () => {
            await expect(userRoles.validateRelations({ userId: randomUUID(), roleId: randomUUID() }))
                .rejects.toThrow();
            await expect(userAttributes.validateRelations({ userId: 'not-a-uuid' }))
                .rejects.toThrow();
        });
    });
});
