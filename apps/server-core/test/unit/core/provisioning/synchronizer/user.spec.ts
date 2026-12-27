/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type {
    Client,
    Permission,
    Role,
    User,
    UserPermission,
    UserRole,
} from '@authup/core-kit';
import { isBCryptHash } from '@authup/kit';
import { MemoryEntityRepository } from '@repoly/memory';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import type {
    IClientRepository,
    IPermissionRepository,
    IRoleRepository,
    IUserPermissionRepository,
    IUserRoleRepository,
} from '../../../../../src/core/entities/index.ts';
import type { UserProvisioningEntity } from '../../../../../src/core/provisioning/entities/user/index.ts';
import { UserCredentialsService } from '../../../../../src/core/authentication/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import { UserProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/user/module.ts';
import { FakePathRepository } from '../../entities/path/fake-repository.ts';
import { FakeUserRepository } from '../../entities/user/fake-repository.ts';
import { FakeSessionManager } from '../../helpers/fake-session-manager.ts';

describe('core/provisioning/synchronizer/user', () => {
    const realmId = randomUUID();

    let userRepository: FakeUserRepository;
    let pathRepository: FakePathRepository;
    let roleRepository: MemoryEntityRepository<Role>;
    let userRoleRepository: MemoryEntityRepository<UserRole>;
    let sessionManager: FakeSessionManager;
    let synchronizer: UserProvisioningSynchronizer;

    beforeEach(() => {
        userRepository = new FakeUserRepository();
        pathRepository = new FakePathRepository();
        roleRepository = new MemoryEntityRepository<Role>();
        userRoleRepository = new MemoryEntityRepository<UserRole>();
        sessionManager = new FakeSessionManager();
        synchronizer = new UserProvisioningSynchronizer({
            sessionManager,
            userRepository,
            pathRepository,
            userRoleRepository: userRoleRepository as
                MemoryEntityRepository<UserRole> & IUserRoleRepository,
            userPermissionRepository: new MemoryEntityRepository<UserPermission>() as
                MemoryEntityRepository<UserPermission> & IUserPermissionRepository,
            clientRepository: new MemoryEntityRepository<Client>() as
                MemoryEntityRepository<Client> & IClientRepository,
            roleRepository: roleRepository as
                MemoryEntityRepository<Role> & IRoleRepository,
            permissionRepository: new MemoryEntityRepository<Permission>() as
                MemoryEntityRepository<Permission> & IPermissionRepository,
        });
    });

    it('should file the user under the declared folder and create it on demand', async () => {
        await synchronizer.synchronize({
            attributes: { name: 'alice', realmId },
            relations: { path: 'sales/berlin' },
        });

        const folder = await pathRepository.findOneBy({ realmId, path: 'sales/berlin' });

        expect(folder).not.toBeNull();

        const user = await userRepository.findOneBy({ name: 'alice', realmId });

        expect(user!.pathId).toEqual(folder!.id);
    });
    // A selective merge picks only the listed attributes, and `pathId` is
    // not one an operator writes by hand: declaring the folder is the ask,
    // so it rides the merge anyway (#3632).
    it('should refile an existing user under a selective merge', async () => {
        const existing = userRepository.seed({
            name: 'alice',
            realmId,
            displayName: 'Alice',
        });

        await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE, attributes: ['displayName'] },
            attributes: {
                name: 'alice',
                realmId,
                displayName: 'Alice B.',
            },
            relations: { path: 'sales' },
        });

        const folder = await pathRepository.findOneBy({ realmId, path: 'sales' });
        const user = await userRepository.findOneBy({ id: existing.id });

        expect(user!.displayName).toEqual('Alice B.');
        expect(user!.pathId).toEqual(folder!.id);
    });

    it('should create no folder for an existing user under createOnly', async () => {
        const existing = userRepository.seed({ name: 'alice', realmId });

        await synchronizer.synchronize({
            attributes: { name: 'alice', realmId },
            relations: { path: 'sales/berlin' },
        });

        expect(pathRepository.getAll()).toHaveLength(0);

        const user = await userRepository.findOneBy({ id: existing.id });

        expect(user!.pathId ?? null).toBeNull();
    });

    it('should bind no role to an existing user under createOnly', async () => {
        roleRepository.seed({
            name: 'realm_admin',
            realmId: null,
            clientId: null,
        });
        userRepository.seed({ name: 'realm-admin', realmId });

        await synchronizer.synchronize({
            attributes: { name: 'realm-admin', realmId },
            relations: { globalRoles: ['*'] },
        });

        expect(userRoleRepository.getAll()).toHaveLength(0);
    });

    // a plain read of a user does not carry its address
    it.each([
        ['replace', { type: ProvisioningEntityStrategyType.REPLACE }],
        ['a merge listing the address', { type: ProvisioningEntityStrategyType.MERGE, attributes: ['email'] }],
    ] as const)('should keep the address of an existing user under %s without one', async (_label, strategy) => {
        const { id } = userRepository.seed({
            name: 'alice',
            realmId,
            email: 'alice@company.org',
        });
        const findOneBy = userRepository.findOneBy.bind(userRepository);

        userRepository.findOneBy = async (where) => {
            const row = await findOneBy(where);

            if (row) {
                Reflect.deleteProperty(row, 'email');
            }

            return row;
        };

        await synchronizer.synchronize({
            strategy: { ...strategy } as UserProvisioningEntity['strategy'],
            attributes: { name: 'alice', realmId },
        });

        expect((await findOneBy({ id }))!.email).toEqual('alice@company.org');
    });

    it('should bind the declared role to a user it creates', async () => {
        const role = roleRepository.seed({
            name: 'realm_admin',
            realmId: null,
            clientId: null,
        });

        await synchronizer.synchronize({
            attributes: { name: 'realm-admin', realmId },
            relations: { globalRoles: ['*'] },
        });

        const user = await userRepository.findOneBy({ name: 'realm-admin', realmId });

        expect(userRoleRepository.getAll()).toEqual([
            expect.objectContaining({ userId: user!.id, roleId: role.id }),
        ]);
    });

    it('should bind the declared role to an existing user under merge', async () => {
        const role = roleRepository.seed({
            name: 'realm_admin',
            realmId: null,
            clientId: null,
        });
        const existing = userRepository.seed({ name: 'realm-admin', realmId });

        await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE, attributes: ['displayName'] },
            attributes: { name: 'realm-admin', realmId },
            relations: { globalRoles: ['*'] },
        });

        expect(userRoleRepository.getAll()).toEqual([
            expect.objectContaining({ userId: existing.id, roleId: role.id }),
        ]);
    });

    describe('password', () => {
        const credentialsService = new UserCredentialsService();
        const strategies = [
            { type: ProvisioningEntityStrategyType.MERGE },
            { type: ProvisioningEntityStrategyType.MERGE, attributes: ['password' as const] },
            { type: ProvisioningEntityStrategyType.REPLACE },
        ];

        const synchronize = async (
            password: string,
            strategy?: Parameters<typeof synchronizer.synchronize>[0]['strategy'],
        ) => {
            await synchronizer.synchronize({
                strategy,
                attributes: {
                    name: 'alice',
                    realmId,
                    password,
                },
            });

            const user = await userRepository.findOneBy({ name: 'alice', realmId });

            return user!.password;
        };

        it('should store the hash of a plaintext password of a user it creates', async () => {
            const stored = await synchronize('first-password');

            expect(isBCryptHash(stored!)).toBe(true);
            expect(await credentialsService.verify('first-password', { password: stored } as User)).toBe(true);
        });

        it('should hash a password that only starts like a bcrypt hash', async () => {
            const stored = await synchronize('$2b$not-a-hash');

            expect(await credentialsService.verify('$2b$not-a-hash', { password: stored } as User)).toBe(true);
        });

        it('should store a bcrypt hash as it is', async () => {
            const hash = await credentialsService.protect('first-password');

            expect(await synchronize(hash)).toEqual(hash);
        });

        it.each(strategies)('should hash a changed password under $type $attributes', async (strategy) => {
            userRepository.seed({
                name: 'alice',
                realmId,
                password: await credentialsService.protect('first-password'),
            });

            const stored = await synchronize('second-password', strategy);

            expect(isBCryptHash(stored!)).toBe(true);
            expect(await credentialsService.verify('second-password', { password: stored } as User)).toBe(true);
        });

        it.each(strategies)('should replace a stored plaintext password under $type $attributes', async (strategy) => {
            userRepository.seed({
                name: 'alice',
                realmId,
                password: 'first-password',
            });

            const stored = await synchronize('first-password', strategy);

            expect(isBCryptHash(stored!)).toBe(true);
            expect(await credentialsService.verify('first-password', { password: stored } as User)).toBe(true);
        });

        it('should leave the password alone under a selective merge that does not list it', async () => {
            const hash = await credentialsService.protect('first-password');

            userRepository.seed({
                name: 'alice',
                realmId,
                password: hash,
            });

            expect(await synchronize('second-password', {
                type: ProvisioningEntityStrategyType.MERGE,
                attributes: ['displayName'],
            })).toEqual(hash);
        });

        it.each(strategies)('should end the sessions of a user whose password it rewrites under $type $attributes', async (strategy) => {
            const user = userRepository.seed({
                name: 'alice',
                realmId,
                password: await credentialsService.protect('first-password'),
            });

            await synchronize('second-password', strategy);

            expect(sessionManager.revokeByOwnerCalls).toEqual([{ sub: user.id, subKind: 'user' }]);
        });

        it.each(strategies)('should keep the sessions of a user whose password is unchanged under $type $attributes', async (strategy) => {
            userRepository.seed({
                name: 'alice',
                realmId,
                password: await credentialsService.protect('first-password'),
            });

            await synchronize('first-password', strategy);

            expect(sessionManager.revokeByOwnerCalls).toHaveLength(0);
        });

        it('should revoke nothing under a selective merge that does not list the password', async () => {
            userRepository.seed({
                name: 'alice',
                realmId,
                password: await credentialsService.protect('first-password'),
            });

            await synchronize('second-password', {
                type: ProvisioningEntityStrategyType.MERGE,
                attributes: ['displayName'],
            });

            expect(sessionManager.revokeByOwnerCalls).toHaveLength(0);
        });

        it('should revoke nothing for a user it creates', async () => {
            await synchronize('first-password');

            expect(sessionManager.revokeByOwnerCalls).toHaveLength(0);
        });
    });
});
