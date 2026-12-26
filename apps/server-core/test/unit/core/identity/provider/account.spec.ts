/*
 * Copyright (c) 2024-2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { BuiltInPolicyType } from '@authup/access';
import type { PolicyData } from '@authup/access';
import type { OAuth2IdentityProvider, Realm, User } from '@authup/core-kit';
import { EntityType, IdentityProviderProtocol, buildUserFakeEmail } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { EntityConflictError } from 'repoly';
import { createNanoID } from '@authup/kit';
import type { IdentityProviderAccountManagerContext, IdentityProviderIdentity } from '../../../../../src/core/index.ts';
import {
    IdentityProviderAccountManager,
    IdentityProviderAttributeMapper,
    IdentityProviderPermissionMapper,
    IdentityProviderRoleMapper,
} from '../../../../../src/core/index.ts';
import { IdentityProviderEnrollmentDeniedError } from '../../../../../src/core/identity/provider/account/enrollment-error.ts';
import type {
    IOAuth2AccessPolicyEvaluator,
    OAuth2AccessPolicyEvaluateDataOptions,
} from '../../../../../src/core/oauth2/access-policy/types.ts';
import claims from '../../../../data/jwt.json';
import {
    IdentityProviderAccountEntity,
    IdentityProviderAccountRepositoryAdapter,
    IdentityProviderAttributeMappingEntity,
    IdentityProviderAttributeMappingRepository,
    IdentityProviderEntity,
    IdentityProviderPermissionMappingEntity,
    IdentityProviderPermissionMappingRepository,
    IdentityProviderRoleMappingEntity,
    IdentityProviderRoleMappingRepository,
    PathEntity,
    PathRepositoryAdapter,
    PermissionEntity,
    RealmEntity,
    RoleEntity,
    UserEntity,
    UserIdentityRepository,
    UserPermissionEntity,
    UserRoleEntity,
} from '../../../../../src/index.ts';
import { RealmRepositoryAdapter } from '../../../../../src/app/modules/database/repositories/realm/repository.ts';
import { DatabaseInjectionKey } from '../../../../../src/app/index.ts';
import { createTestApplication } from '../../../../app/index.ts';

describe('core/identity/provider/account', () => {
    const suite = createTestApplication();

    let realm : Realm;

    let provider : OAuth2IdentityProvider;

    let accountManager : IdentityProviderAccountManager;

    let accountManagerContext : IdentityProviderAccountManagerContext;

    let accountRepository : IdentityProviderAccountRepositoryAdapter;

    let identity : IdentityProviderIdentity;

    beforeAll(async () => {
        await suite.setup();

        const realmRepository = new RealmRepositoryAdapter(
            suite.dataSource.getRepository(RealmEntity),
            suite.container.resolve(DatabaseInjectionKey.QueryCache),
        );

        realm = await realmRepository.resolve('', true);

        const repository = suite.dataSource.getRepository(IdentityProviderEntity);

        provider = {
            authorizeUrl: '',
            tokenUrl: '',
            name: 'keycloak',
            enabled: true,
            protocol: IdentityProviderProtocol.OAUTH2,
            clientId: 'client',
            clientSecret: 'start123',
            realmId: realm.id,
        } as OAuth2IdentityProvider;

        await repository.save(provider);

        identity = {
            id: 'foo',
            data: claims,
            attributeCandidates: { name: ['fooBarBaz'] },
            provider,
        };

        const attributeMapperRepository = new IdentityProviderAttributeMappingRepository(suite.dataSource);
        const attributeMapper = new IdentityProviderAttributeMapper(attributeMapperRepository);

        const roleMapperFinder = new IdentityProviderRoleMappingRepository(suite.dataSource);
        const roleMapper = new IdentityProviderRoleMapper(roleMapperFinder);

        const permissionMapperRepository = new IdentityProviderPermissionMappingRepository(suite.dataSource);
        const permissionMapper = new IdentityProviderPermissionMapper(permissionMapperRepository);

        accountRepository = new IdentityProviderAccountRepositoryAdapter(suite.dataSource);

        const userRepository = new UserIdentityRepository({
            repository: suite.dataSource.getRepository(UserEntity),
            userPermissionRepository: suite.dataSource.getRepository(UserPermissionEntity),
            userRoleRepository: suite.dataSource.getRepository(UserRoleEntity),
            cache: suite.container.resolve(DatabaseInjectionKey.QueryCache),
            realmRepository: new RealmRepositoryAdapter(
                suite.dataSource.getRepository(RealmEntity),
                suite.container.resolve(DatabaseInjectionKey.QueryCache),
            ),
        });

        accountManagerContext = {
            attributeMapper,
            roleMapper,
            permissionMapper,
            userRepository,
            repository: accountRepository,
            pathRepository: new PathRepositoryAdapter({
                repository: suite.dataSource.getRepository(PathEntity),
                realmRepository: suite.dataSource.getRepository(RealmEntity),
            }),
        };
        accountManager = new IdentityProviderAccountManager(accountManagerContext);
    });

    afterAll(async () => {
        await suite.teardown();

        realm = undefined as unknown as Realm;
        accountManager = undefined as unknown as IdentityProviderAccountManager;
    });

    it('should create user', async () => {
        const account = await accountManager.save(identity);

        expect(account).toBeDefined();

        expect(account.id).toBeDefined();
        expect(account.user.id).toBeDefined();
        expect(account.user.name).toEqual('foobarbaz');
        expect(account.user.email).toEqual(buildUserFakeEmail('foobarbaz'));
    });

    it('should not carry the created user in the account event', async () => {
        const publisher = suite.container.resolve(DatabaseInjectionKey.DomainEventPublisher);
        const publish = vi.spyOn(publisher, 'safePublish');

        try {
            const account = await accountManager.save({
                data: claims,
                id: 'event-payload',
                attributeCandidates: { name: ['event-payload'] },
                provider,
            });

            const event = publish.mock.calls
                .map(([input]) => input.content)
                .find((content) => content.type === EntityType.IDENTITY_PROVIDER_ACCOUNT);

            expect(event?.data).toMatchObject({ id: account.id, userId: account.user.id });
            expect(event?.data).not.toHaveProperty('user');
        } finally {
            publish.mockRestore();
        }
    });

    it('should create user with alternative name', async () => {
        const account = await accountManager.save({
            data: claims,
            id: 'bar',
            attributeCandidates: {
                name: [
                    'admin', // exists
                    '', // invalid due validation rules
                    'bar', // valid
                ],
            },
            provider,
        });

        expect(account.id).toBeDefined();
        expect(account.user.id).toBeDefined();
        expect(account.user.name).toEqual('bar');
        expect(account.user.email).toEqual(buildUserFakeEmail('bar'));
    });

    it('should create user with random name', async () => {
        const account = await accountManager.save({
            data: claims,
            id: 'baz',
            attributeCandidates: {
                name: [
                    'admin', // exists
                ],
            },
            provider,
        });

        expect(account.id).toBeDefined();
        expect(account.user.id).toBeDefined();
        expect(account.user.name).not.toEqual('admin');
    });

    it('should create user only once', async () => {
        let account = await accountManager.save(identity);

        expect(account).toBeDefined();

        const accountId = account.id;
        const userId = account.user.id;

        account = await accountManager.save(identity);
        expect(account).toBeDefined();

        expect(account.id).toEqual(accountId);
        expect(account.user.id).toEqual(userId);
    });

    it('should keep one external identity on one user', async () => {
        const account = await accountManager.save(identity);
        // a user without any link, so only the (providerUserId, providerId)
        // index can reject
        const userRepository = suite.dataSource.getRepository(UserEntity);
        const other = await userRepository.save(userRepository.create({
            name: 'qux',
            email: buildUserFakeEmail('qux'),
            realmId: realm.id,
        }));

        // straight through the adapter, past the manager's own pre-check:
        // the unique index answers, translated into the domain conflict
        await expect(accountRepository.save({
            providerId: provider.id,
            providerUserId: identity.id,
            providerRealmId: provider.realmId,
            userId: other.id,
            userRealmId: other.realmId,
        })).rejects.toBeInstanceOf(EntityConflictError);

        const linked = await accountRepository.findOneByProviderIdentity(identity);

        expect(linked?.id).toEqual(account.id);
        expect(linked?.userId).toEqual(account.user.id);
    });

    it('should converge the loser of two concurrent first logins onto the winner', async () => {
        const buildRacer = () : IdentityProviderIdentity => ({
            data: claims,
            id: 'racer',
            attributeCandidates: { name: ['racer'] },
            provider,
        });
        const winner = await accountManager.save(buildRacer());

        const users = suite.dataSource.getRepository(UserEntity);
        const accounts = suite.dataSource.getRepository(IdentityProviderAccountEntity);
        const usersBefore = await users.count();

        // the loser read "not linked" before the winner's insert landed; only
        // the unique index sees the winner
        vi.spyOn(accountRepository, 'findOneByProviderIdentity').mockResolvedValueOnce(null);

        const loser = await accountManager.save(buildRacer());

        expect(loser.id).toEqual(winner.id);
        expect(loser.user.id).toEqual(winner.user.id);
        expect(await accounts.countBy({ providerId: provider.id, providerUserId: 'racer' })).toEqual(1);
        // the user the loser provisioned is gone again
        expect(await users.count()).toEqual(usersBefore);
    });

    it('should synchronize roles', async () => {
        const roleRepository = suite.dataSource.getRepository(RoleEntity);
        const role = roleRepository.create({ name: createNanoID() });

        await roleRepository.save(role);

        const idpRoleMappingRepository = suite.dataSource.getRepository(IdentityProviderRoleMappingEntity);
        const idpRoleMapping = idpRoleMappingRepository.create({
            synchronizationMode: 'always',
            name: 'realm_access.roles.*',
            value: 'movies:read',
            roleId: role.id,
            roleRealmId: role.realmId,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        });

        await idpRoleMappingRepository.save(idpRoleMapping);

        const account = await accountManager.save(identity);

        expect(account).toBeDefined();

        const userRoleRepository = suite.dataSource.getRepository(UserRoleEntity);
        const userRole = await userRoleRepository.find({
            where: {
                roleId: role.id,
                userId: account.userId,
            },
        });

        expect(userRole).toBeDefined();
    });

    it('should not synchronize roles', async () => {
        const roleRepository = suite.dataSource.getRepository(RoleEntity);
        const role = roleRepository.create({ name: createNanoID() });

        await roleRepository.save(role);

        const roleMappingRepository = suite.dataSource.getRepository(IdentityProviderRoleMappingEntity);
        const roleMapping = roleMappingRepository.create({
            synchronizationMode: 'always',
            name: 'realm_access.roles.*',
            value: 'admin',
            roleId: role.id,
            roleRealmId: role.realmId,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        });

        await roleMappingRepository.save(roleMapping);

        const account = await accountManager.save(identity);

        expect(account).toBeDefined();

        const userRoleRepository = suite.dataSource.getRepository(UserRoleEntity);
        const userRole = await userRoleRepository.findOne({
            where: {
                roleId: role.id,
                userId: account.userId,
            },
        });

        expect(userRole).toEqual(null);
    });

    it('should synchronize permissions', async () => {
        const permissionRepository = suite.dataSource.getRepository(PermissionEntity);
        const permission = permissionRepository.create({ name: createNanoID() });

        await permissionRepository.save(permission);

        const idpPermissionMappingRepository = suite.dataSource.getRepository(IdentityProviderPermissionMappingEntity);
        const idpPermissionMapping = idpPermissionMappingRepository.create({
            synchronizationMode: 'always',
            name: 'realm_access.roles.*',
            value: 'movies:read',
            permissionId: permission.id,
            permissionRealmId: permission.realmId,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        });

        await idpPermissionMappingRepository.save(idpPermissionMapping);

        const account = await accountManager.save(identity);

        expect(account).toBeDefined();

        const userPermissionRepository = suite.dataSource.getRepository(UserPermissionEntity);
        const userPermission = await userPermissionRepository.findOne({
            where: {
                permissionId: permission.id,
                userId: account.userId,
            },
        });

        expect(userPermission).toBeDefined();

        await userPermissionRepository.remove(userPermission!);
    });

    it('should not synchronize permissions', async () => {
        const permissionRepository = suite
            .dataSource
            .getRepository(PermissionEntity);

        const permission = permissionRepository.create({ name: createNanoID() });

        await permissionRepository.save(permission);

        const idpPermissionMappingRepository = suite
            .dataSource
            .getRepository(IdentityProviderPermissionMappingEntity);

        const idpPermissionMapping = idpPermissionMappingRepository.create({
            synchronizationMode: 'always',
            name: 'realm_access.roles.*',
            value: 'admin',
            permissionId: permission.id,
            permissionRealmId: permission.realmId,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        });

        await idpPermissionMappingRepository.save(idpPermissionMapping);

        const account = await accountManager.save(identity);

        expect(account).toBeDefined();

        const userPermissionRepository = suite.dataSource.getRepository(UserPermissionEntity);
        const userPermission = await userPermissionRepository.findOne({
            where: {
                permissionId: permission.id,
                userId: account.userId,
            },
        });

        expect(userPermission).toEqual(null);
    });

    it('should clear emailVerified when a mapped address differs from the stored one', async () => {
        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const mapping = await mappings.save(mappings.create({
            synchronizationMode: 'always',
            targetName: 'email',
            targetValue: 'mapped@example.com',
            providerId: provider.id,
            providerRealmId: provider.realmId,
        }));

        const buildIdentity = () : IdentityProviderIdentity => ({
            data: claims,
            id: 'mailer',
            attributeCandidates: { name: ['mailer'] },
            provider,
        });
        const created = await accountManager.save(buildIdentity());

        expect(created.user.email).toEqual('mapped@example.com');

        // the address was changed and vouched for in authup meanwhile
        const users = suite.dataSource.getRepository(UserEntity);

        await users.update(created.user.id, { email: 'verified@example.com', emailVerified: true });

        await accountManager.save(buildIdentity());

        const row = await users.findOne({
            where: { id: created.user.id },
            select: {
                id: true,
                email: true,
                emailVerified: true,
            },
        });

        expect(row?.email).toEqual('mapped@example.com');
        expect(row?.emailVerified).toEqual(false);

        await mappings.remove(mapping);
    });

    it('should keep emailVerified when the mapped address matches the stored one', async () => {
        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const mapping = await mappings.save(mappings.create({
            synchronizationMode: 'always',
            targetName: 'email',
            targetValue: 'same@example.com',
            providerId: provider.id,
            providerRealmId: provider.realmId,
        }));

        const buildIdentity = () : IdentityProviderIdentity => ({
            data: claims,
            id: 'mailer-same',
            attributeCandidates: { name: ['mailer-same'] },
            provider,
        });
        const created = await accountManager.save(buildIdentity());

        const users = suite.dataSource.getRepository(UserEntity);

        await users.update(created.user.id, { emailVerified: true });

        await accountManager.save(buildIdentity());

        const row = await users.findOne({
            where: { id: created.user.id },
            select: {
                id: true,
                email: true,
                emailVerified: true,
            },
        });

        expect(row?.email).toEqual('same@example.com');
        expect(row?.emailVerified).toEqual(true);

        await mappings.remove(mapping);
    });

    describe('a pending reset code', () => {
        const pending = {
            resetHash: 'pending-reset-digest',
            resetExpires: new Date(Date.now() + 60_000).toISOString(),
        };

        let saved: IdentityProviderAttributeMappingEntity[] = [];

        afterEach(async () => {
            await suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity).remove(saved);
            saved = [];
        });

        const setup = async (id: string, address: string, verified?: boolean) => {
            const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);

            saved.push(await mappings.save(mappings.create({
                synchronizationMode: 'always',
                targetName: 'email',
                targetValue: address,
                providerId: provider.id,
                providerRealmId: provider.realmId,
            })));

            if (typeof verified === 'boolean') {
                saved.push(await mappings.save(mappings.create({
                    synchronizationMode: 'always',
                    name: 'email_verified',
                    targetName: 'emailVerified',
                    targetValue: null,
                    providerId: provider.id,
                    providerRealmId: provider.realmId,
                })));
            }

            const buildIdentity = () : IdentityProviderIdentity => ({
                data: typeof verified === 'boolean' ? { ...claims, email_verified: verified } : claims,
                id,
                attributeCandidates: { name: [id] },
                provider,
            });

            const created = await accountManager.save(buildIdentity());

            return {
                userId: created.user.id,
                login: () => accountManager.save(buildIdentity()),
            };
        };

        const readReset = (id: string) => suite.dataSource.getRepository(UserEntity).findOne({
            where: { id },
            select: {
                id: true,
                resetHash: true,
                resetExpires: true,
            },
        });

        it('should be cleared when a sync changes the address', async () => {
            const { userId, login } = await setup('reset-changed', 'reset-changed@example.com');

            await suite.dataSource.getRepository(UserEntity).update(userId, {
                email: 'elsewhere@example.com',
                ...pending,
            });

            await login();

            const row = await readReset(userId);

            expect(row?.resetHash).toBeNull();
            expect(row?.resetExpires).toBeNull();
        });

        it('should be cleared when a sync changes the address and maps its verification', async () => {
            const { userId, login } = await setup('reset-verified', 'reset-verified@example.com', true);

            await suite.dataSource.getRepository(UserEntity).update(userId, {
                email: 'elsewhere-verified@example.com',
                ...pending,
            });

            await login();

            const row = await readReset(userId);

            expect(row?.resetHash).toBeNull();
            expect(row?.resetExpires).toBeNull();
        });

        it('should be kept when the address is unchanged', async () => {
            const { userId, login } = await setup('reset-same', 'reset-same@example.com');

            await suite.dataSource.getRepository(UserEntity).update(userId, pending);

            await login();

            const row = await readReset(userId);

            expect(row?.resetHash).toEqual(pending.resetHash);
            expect(row?.resetExpires).toEqual(pending.resetExpires);
        });
    });

    it('should map unknown keys into attributes and drop the ones the rules refuse', async () => {
        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const created = await mappings.save([
            mappings.create({
                synchronizationMode: 'always',
                targetName: 'department',
                targetValue: 'sales',
                providerId: provider.id,
                providerRealmId: provider.realmId,
            }),
            mappings.create({
                synchronizationMode: 'always',
                targetName: 'not a key',
                targetValue: 'x',
                providerId: provider.id,
                providerRealmId: provider.realmId,
            }),
        ]);

        const account = await accountManager.save({
            data: claims,
            id: 'custom-attributes',
            attributeCandidates: { name: ['custom-attributes'] },
            provider,
        });

        const user = await accountManagerContext.userRepository.findOneById(account.user.id);

        expect(user?.attributes).toEqual({ department: 'sales' });

        await mappings.remove(created);
    });

    it('should drop a new mapped key past the custom attribute limit, never failing the login', async () => {
        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const created = await mappings.save([
            mappings.create({
                synchronizationMode: 'always',
                targetName: 'department',
                targetValue: 'sales',
                providerId: provider.id,
                providerRealmId: provider.realmId,
            }),
            mappings.create({
                synchronizationMode: 'always',
                targetName: 'team',
                targetValue: 'ops',
                providerId: provider.id,
                providerRealmId: provider.realmId,
            }),
        ]);

        const identity = {
            data: claims,
            id: 'custom-attributes-full',
            attributeCandidates: { name: ['custom-attributes-full'] },
            provider,
        };

        const first = await accountManager.save(identity);
        const linked = await accountManagerContext.userRepository.findOneById(first.user.id);

        expect(linked).toBeTruthy();

        // fill the user to the limit, `department` included, `team` not
        const full = Object.fromEntries(Array.from({ length: 99 }, (_, i) => [`k${i}`, i]));

        await accountManagerContext.userRepository.save({
            ...linked!,
            attributes: {
                ...full,
                department: 'legal',
                team: null,
            },
        });

        const second = await accountManager.save(identity);
        const user = await accountManagerContext.userRepository.findOneById(second.user.id);

        expect(Object.keys(user?.attributes ?? {})).toHaveLength(100);
        expect(user?.attributes?.department).toEqual('sales');
        expect(user?.attributes?.team).toBeUndefined();

        await mappings.remove(created);
    });

    it('should drop a mapped locale that is not a BCP47 tag', async () => {
        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const created = await mappings.save([
            mappings.create({
                synchronizationMode: 'always',
                targetName: 'locale',
                targetValue: 'x'.repeat(100),
                providerId: provider.id,
                providerRealmId: provider.realmId,
            }),
            mappings.create({
                synchronizationMode: 'always',
                targetName: 'colorMode',
                targetValue: 'dark',
                providerId: provider.id,
                providerRealmId: provider.realmId,
            }),
        ]);

        const account = await accountManager.save({
            data: claims,
            id: 'preferences',
            attributeCandidates: { name: ['preferences'] },
            provider,
        });

        const user = await accountManagerContext.userRepository.findOneById(account.user.id);

        expect(user).toBeDefined();
        expect(user!.locale).toBeUndefined();
        expect(user!.colorMode).toEqual('dark');

        await mappings.remove(created);
    });

    it('should not rename a linked user when the update save fails', async () => {
        const account = await accountManager.save({
            data: claims,
            id: 'rename-guard',
            attributeCandidates: { name: ['rename-guard'] },
            provider,
        });

        expect(account.user.name).toEqual('rename-guard');

        const spy = vi.spyOn(accountManagerContext.userRepository, 'save')
            .mockRejectedValueOnce(new Error('transient'));

        try {
            await expect(accountManager.save({
                data: claims,
                id: 'rename-guard',
                attributeCandidates: { name: ['rename-guard-other'] },
                provider,
            })).rejects.toThrow('transient');
        } finally {
            spy.mockRestore();
        }

        const user = await accountManagerContext.userRepository.findOneById(account.user.id);

        expect(user?.name).toEqual('rename-guard');
    });

    it('should file a provisioned user under sources/<provider>', async () => {
        const account = await accountManager.save({
            data: claims,
            id: 'filed',
            attributeCandidates: { name: ['filed'] },
            provider,
        });

        const paths = suite.dataSource.getRepository(PathEntity);
        const folder = await paths.findOneBy({
            path: 'sources/keycloak',
            realmId: realm.id,
        });

        expect(folder).not.toBeNull();
        expect(account.user.pathId).toEqual(folder!.id);

        const parent = await paths.findOneBy({ id: folder!.parentId! });

        expect(parent?.path).toEqual('sources');
    });

    it('should keep the folder on a second login', async () => {
        const buildIdentity = () : IdentityProviderIdentity => ({
            data: claims,
            id: 'refiled',
            attributeCandidates: { name: ['refiled'] },
            provider,
        });
        const created = await accountManager.save(buildIdentity());

        const paths = suite.dataSource.getRepository(PathEntity);
        const source = await paths.findOneBy({
            path: 'sources/keycloak',
            realmId: realm.id,
        });

        expect(source).not.toBeNull();
        expect(created.user.pathId).toEqual(source!.id);

        // an operator moved the user out of the provider's folder
        const target = await paths.save(paths.create({
            name: 'staff',
            path: 'staff',
            realmId: realm.id,
        }));

        const users = suite.dataSource.getRepository(UserEntity);

        await users.update(created.user.id, { pathId: target.id });

        await accountManager.save(buildIdentity());

        const row = await users.findOneBy({ id: created.user.id });

        expect(row?.pathId).toEqual(target.id);
    });

    it('should let a mapping win', async () => {
        const paths = suite.dataSource.getRepository(PathEntity);
        const folder = await paths.save(paths.create({
            name: 'mapped',
            path: 'mapped',
            realmId: realm.id,
        }));

        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const mapping = await mappings.save(mappings.create({
            synchronizationMode: 'always',
            targetName: 'pathId',
            targetValue: folder.id,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        }));

        const pathsBefore = await paths.count();

        const account = await accountManager.save({
            data: claims,
            id: 'mapped-folder',
            attributeCandidates: { name: ['mapped-folder'] },
            provider,
        });

        expect(account.user.pathId).toEqual(folder.id);
        // the default never ran, so it created no folder of its own
        expect(await paths.count()).toEqual(pathsBefore);

        await mappings.remove(mapping);
    });

    it('should accept a mapping naming a global folder', async () => {
        const paths = suite.dataSource.getRepository(PathEntity);
        const folder = await paths.save(paths.create({
            name: 'mapped-global',
            path: 'mapped-global',
            realmId: null,
        }));

        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const mapping = await mappings.save(mappings.create({
            synchronizationMode: 'always',
            targetName: 'pathId',
            targetValue: folder.id,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        }));

        try {
            const account = await accountManager.save({
                data: claims,
                id: 'mapped-global-folder',
                attributeCandidates: { name: ['mapped-global-folder'] },
                provider,
            });

            expect(account.user.pathId).toEqual(folder.id);
        } finally {
            await mappings.remove(mapping);
        }
    });

    it('should refuse a mapping naming a folder of another realm', async () => {
        const realms = suite.dataSource.getRepository(RealmEntity);
        const foreignRealm = await realms.save(realms.create({ name: `foreign-${createNanoID()}` }));

        const paths = suite.dataSource.getRepository(PathEntity);
        const folder = await paths.save(paths.create({
            name: 'foreign',
            path: 'foreign',
            realmId: foreignRealm.id,
        }));

        const mappings = suite.dataSource.getRepository(IdentityProviderAttributeMappingEntity);
        const mapping = await mappings.save(mappings.create({
            synchronizationMode: 'always',
            targetName: 'pathId',
            targetValue: folder.id,
            providerId: provider.id,
            providerRealmId: provider.realmId,
        }));

        const users = suite.dataSource.getRepository(UserEntity);

        // the `path` relation is ungated, so a foreign folder would travel on every list read of this realm
        await expect(accountManager.save({
            data: claims,
            id: 'foreign-folder',
            attributeCandidates: { name: ['foreign-folder'] },
            provider,
        })).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

        // the refusal lands before the write, so no user is provisioned
        expect(await users.findOneBy({ name: 'foreign-folder' })).toBeNull();
        expect(await accountRepository.findOneByProviderIdentity({
            id: 'foreign-folder',
            data: claims,
            provider,
        })).toBeNull();

        await mappings.remove(mapping);
        await paths.remove(folder);
        await realms.remove(foreignRealm);
    });

    /**
     * The provider's enrollment gate (#PR060): two extra attributes decide
     * whether a FIRST login for an unknown subject may create a user. The
     * manager reads them off `identity.provider`, so each case hands it a
     * copy of the provider carrying the attribute under test.
     */
    describe('enrollment gating', () => {
        type EvaluateDataCall = {
            policyId: string,
            data: PolicyData,
            options?: OAuth2AccessPolicyEvaluateDataOptions,
        };

        type Verdict = boolean | ((attributes: User) => boolean);

        class FakeEnrollmentPolicyEvaluator implements Pick<IOAuth2AccessPolicyEvaluator, 'evaluateData'> {
            public calls: EvaluateDataCall[] = [];

            protected verdict: Verdict;

            constructor(verdict: Verdict) {
                this.verdict = verdict;
            }

            async evaluateData(
                policyId: string,
                data: PolicyData,
                options?: OAuth2AccessPolicyEvaluateDataOptions,
            ): Promise<boolean> {
                this.calls.push({
                    policyId,
                    data,
                    options,
                });

                if (typeof this.verdict === 'function') {
                    return this.verdict(data.get<User>(BuiltInPolicyType.ATTRIBUTES));
                }

                return this.verdict;
            }
        }

        const buildIdentity = (id: string, gated: OAuth2IdentityProvider) : IdentityProviderIdentity => ({
            data: claims,
            id,
            attributeCandidates: { name: [id] },
            provider: gated,
        });

        const withAttributes = (attributes: Partial<OAuth2IdentityProvider>) : OAuth2IdentityProvider => ({
            ...provider,
            ...attributes,
        });

        it('should create an active user when the provider declares no gate', async () => {
            const account = await accountManager.save(buildIdentity('enrollment-open', provider));

            const users = suite.dataSource.getRepository(UserEntity);
            const row = await users.findOneBy({ id: account.user.id });

            expect(row?.name).toEqual('enrollment-open');
            expect(row?.active).toEqual(true);
        });

        it('should refuse a first login while enrollment is disabled', async () => {
            const gated = withAttributes({ enrollmentEnabled: false });

            await expect(accountManager.save(buildIdentity('enrollment-closed', gated)))
                .rejects.toBeInstanceOf(IdentityProviderEnrollmentDeniedError);

            // the gate runs before the first write, so nothing is left behind
            const users = suite.dataSource.getRepository(UserEntity);

            expect(await users.findOneBy({ name: 'enrollment-closed' })).toBeNull();
            expect(await accountRepository.findOneByProviderIdentity(buildIdentity('enrollment-closed', gated)))
                .toBeNull();
        });

        it('should keep a linked account logging in while enrollment is disabled', async () => {
            const linked = await accountManager.save(buildIdentity('enrollment-linked', provider));

            const gated = withAttributes({ enrollmentEnabled: false });
            const again = await accountManager.save(buildIdentity('enrollment-linked', gated));

            expect(again.id).toEqual(linked.id);
            expect(again.user.id).toEqual(linked.user.id);
        });

        it('should refuse a first login the enrollment policy denies', async () => {
            const evaluator = new FakeEnrollmentPolicyEvaluator(false);
            const manager = new IdentityProviderAccountManager({
                ...accountManagerContext,
                enrollmentPolicyEvaluator: evaluator,
            });

            const policyId = randomUUID();
            const gated = withAttributes({ enrollmentPolicyId: policyId });

            await expect(manager.save(buildIdentity('enrollment-denied', gated)))
                .rejects.toBeInstanceOf(IdentityProviderEnrollmentDeniedError);

            expect(evaluator.calls).toHaveLength(1);

            const [call] = evaluator.calls;

            expect(call.policyId).toEqual(policyId);
            expect(call.options).toEqual({ realmId: realm.id });
            // the bag is the validated row the login would have created, and
            // nothing else: no identity exists yet
            expect(call.data.has(BuiltInPolicyType.ATTRIBUTES)).toBe(true);
            expect(call.data.has(BuiltInPolicyType.IDENTITY)).toBe(false);
            expect(call.data.get<User>(BuiltInPolicyType.ATTRIBUTES)).toMatchObject({
                name: 'enrollment-denied',
                realmId: realm.id,
            });

            // the row as it would be stored: the provider's default folder is
            // resolved before the verdict, so a pathId rule can name it
            const folder = await suite.dataSource.getRepository(PathEntity)
                .findOneBy({ realmId: realm.id, path: 'sources/keycloak' });

            expect(folder).not.toBeNull();
            expect(call.data.get<User>(BuiltInPolicyType.ATTRIBUTES).pathId).toEqual(folder!.id);

            const users = suite.dataSource.getRepository(UserEntity);

            expect(await users.findOneBy({ name: 'enrollment-denied' })).toBeNull();
        });

        it('should create the user the enrollment policy permits', async () => {
            const evaluator = new FakeEnrollmentPolicyEvaluator(true);
            const manager = new IdentityProviderAccountManager({
                ...accountManagerContext,
                enrollmentPolicyEvaluator: evaluator,
            });

            const gated = withAttributes({ enrollmentPolicyId: randomUUID() });
            const account = await manager.save(buildIdentity('enrollment-permitted', gated));

            expect(account.user.name).toEqual('enrollment-permitted');
            expect(evaluator.calls).toHaveLength(1);

            const users = suite.dataSource.getRepository(UserEntity);

            expect(await users.findOneBy({ name: 'enrollment-permitted' })).not.toBeNull();
        });

        it('should decide the enrollment policy again when a name collision renames the row', async () => {
            // only corp- names may enroll; a local corp-alice already exists,
            // unlinked, so the save collides and the retry loop falls back to
            // the next upstream candidate, a name the policy never approved
            // read at call time: the bag is the row object itself, which the
            // retry loop renames in place after the first verdict
            const seen : string[] = [];
            const evaluator = new FakeEnrollmentPolicyEvaluator((attributes) => {
                seen.push(attributes.name);

                return attributes.name.startsWith('corp-');
            });
            const manager = new IdentityProviderAccountManager({
                ...accountManagerContext,
                enrollmentPolicyEvaluator: evaluator,
            });

            const users = suite.dataSource.getRepository(UserEntity);

            await users.save(users.create({
                name: 'corp-alice',
                email: buildUserFakeEmail('corp-alice'),
                realmId: realm.id,
            }));

            const gated = withAttributes({ enrollmentPolicyId: randomUUID() });
            const colliding = buildIdentity('enrollment-collision', gated);

            colliding.attributeCandidates = { name: ['corp-alice', 'mallory'] };

            await expect(manager.save(colliding))
                .rejects.toBeInstanceOf(IdentityProviderEnrollmentDeniedError);

            // the gate saw the approved name first and the renamed row second
            expect(seen).toEqual(['corp-alice', 'mallory']);

            expect(await users.findOneBy({ name: 'mallory' })).toBeNull();
            expect(await accountRepository.findOneByProviderIdentity(colliding)).toBeNull();
        });

        it('should refuse a first login when no evaluator is wired to decide the policy', async () => {
            // fail closed: the default manager of this suite carries none
            const gated = withAttributes({ enrollmentPolicyId: randomUUID() });

            await expect(accountManager.save(buildIdentity('enrollment-undecided', gated)))
                .rejects.toBeInstanceOf(IdentityProviderEnrollmentDeniedError);

            const users = suite.dataSource.getRepository(UserEntity);

            expect(await users.findOneBy({ name: 'enrollment-undecided' })).toBeNull();
        });
    });
});
