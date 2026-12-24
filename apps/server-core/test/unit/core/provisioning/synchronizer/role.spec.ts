/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Permission, RolePermission } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { RoleProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/role/module.ts';
import type { RoleProvisioningEntity } from '../../../../../src/core/provisioning/entities/role/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import type { IPermissionRepository, IRolePermissionRepository } from '../../../../../src/core/entities/index.ts';
import { FakeClientRepository } from '../../entities/client/fake-repository.ts';
import { FakePolicyRepository } from '../../entities/policy/fake-repository.ts';
import { FakeRoleRepository } from '../../entities/role/fake-repository.ts';

describe('core/provisioning/synchronizer/role', () => {
    let roleRepository: FakeRoleRepository;
    let permissionRepository: MemoryEntityRepository<Permission>;
    let rolePermissionRepository: MemoryEntityRepository<RolePermission>;
    let policyRepository: FakePolicyRepository;
    let synchronizer: RoleProvisioningSynchronizer;
    const realmId = randomUUID();

    beforeEach(() => {
        roleRepository = new FakeRoleRepository();
        policyRepository = new FakePolicyRepository();
        permissionRepository = new MemoryEntityRepository<Permission>();
        rolePermissionRepository = new MemoryEntityRepository<RolePermission>();
        synchronizer = new RoleProvisioningSynchronizer({
            repository: roleRepository,
            clientRepository: new FakeClientRepository(),
            policyRepository,
            permissionRepository: permissionRepository as
                MemoryEntityRepository<Permission> & IPermissionRepository,
            rolePermissionRepository: rolePermissionRepository as
                MemoryEntityRepository<RolePermission> & IRolePermissionRepository,
        });

        permissionRepository.seed({
            name: 'realm_update',
            realmId: null,
            clientId: null,
        });
    });

    function buildInput(strategy?: ProvisioningEntityStrategyType) : RoleProvisioningEntity {
        return {
            ...(strategy ? { strategy: { type: strategy } } : {}),
            attributes: { name: 'ops', realmId },
            relations: { globalPermissions: ['*'] },
        } as RoleProvisioningEntity;
    }

    it('should bind no permission to an existing role under createOnly', async () => {
        roleRepository.seed({
            name: 'ops',
            realmId,
            clientId: null,
        });

        await synchronizer.synchronize(buildInput());

        expect(rolePermissionRepository.getAll()).toHaveLength(0);
    });

    it('should bind the declared permission to a role it creates', async () => {
        await synchronizer.synchronize(buildInput());

        const stored = await roleRepository.findOneBy({ name: 'ops', realmId });

        expect(rolePermissionRepository.getAll()).toEqual([
            expect.objectContaining({ roleId: stored!.id }),
        ]);
    });

    it('should bind the declared permission to an existing role under merge', async () => {
        const existing = roleRepository.seed({
            name: 'ops',
            realmId,
            clientId: null,
        });

        await synchronizer.synchronize(buildInput(ProvisioningEntityStrategyType.MERGE));

        expect(rolePermissionRepository.getAll()).toEqual([
            expect.objectContaining({ roleId: existing.id }),
        ]);
    });

    it('should bind the declared permission to an existing built-in role under createOnly', async () => {
        const existing = roleRepository.seed({
            name: 'ops',
            realmId,
            clientId: null,
            builtIn: true,
        });

        await synchronizer.synchronize(buildInput());

        expect(rolePermissionRepository.getAll()).toEqual([
            expect.objectContaining({ roleId: existing.id }),
        ]);
    });

    it('should stamp the named global policy and reach on every generated binding', async () => {
        const policy = policyRepository.seed({ name: 'p', realmId: null });

        await synchronizer.synchronize({
            attributes: { name: 'ops', realmId },
            relations: {
                globalPermissions: ['*'],
                globalPermissionsRealmScope: 'own',
                globalPermissionsPolicy: 'p',
            },
        } as RoleProvisioningEntity);

        expect(rolePermissionRepository.getAll()).toEqual([
            expect.objectContaining({ realmScope: 'own', policyId: policy.id }),
        ]);
    });

    it('should refuse an unknown policy name', async () => {
        await expect(synchronizer.synchronize({
            attributes: { name: 'ops', realmId },
            relations: {
                globalPermissions: ['*'],
                globalPermissionsRealmScope: 'own',
                globalPermissionsPolicy: 'missing',
            },
        } as RoleProvisioningEntity)).rejects.toThrow(/missing/);

        expect(roleRepository.getAll()).toEqual([]);
    });

    it('should refuse a client-owned policy as the named global policy', async () => {
        policyRepository.seed({
            name: 'p',
            realmId: null,
            clientId: randomUUID(),
        });

        await expect(synchronizer.synchronize({
            attributes: { name: 'ops', realmId },
            relations: {
                globalPermissions: ['*'],
                globalPermissionsPolicy: 'p',
            },
        } as RoleProvisioningEntity)).rejects.toThrow(/p does not exist/);
    });

    it('should ignore an unknown policy name of an existing role under createOnly', async () => {
        roleRepository.seed({
            name: 'ops',
            realmId,
            clientId: null,
        });

        await synchronizer.synchronize({
            attributes: { name: 'ops', realmId },
            relations: {
                globalPermissions: ['*'],
                globalPermissionsPolicy: 'missing',
            },
        } as RoleProvisioningEntity);

        expect(rolePermissionRepository.getAll()).toHaveLength(0);
    });

    it('should stamp the named policy when no reach is declared', async () => {
        const policy = policyRepository.seed({ name: 'p', realmId: null });

        await synchronizer.synchronize({
            attributes: { name: 'ops', realmId },
            relations: {
                globalPermissions: ['*'],
                globalPermissionsPolicy: 'p',
            },
        } as RoleProvisioningEntity);

        expect(rolePermissionRepository.getAll()).toEqual([
            expect.objectContaining({ policyId: policy.id }),
        ]);
    });

    describe('declared-only wildcard', () => {
        function buildSynchronizer(globalPermissions?: string[]) {
            return new RoleProvisioningSynchronizer({
                repository: roleRepository,
                clientRepository: new FakeClientRepository(),
                policyRepository,
                permissionRepository: permissionRepository as
                    MemoryEntityRepository<Permission> & IPermissionRepository,
                rolePermissionRepository: rolePermissionRepository as
                    MemoryEntityRepository<RolePermission> & IRolePermissionRepository,
                globalPermissions,
            });
        }

        function buildDeclaredOnlyInput(globalPermissions: string[] = ['*']) : RoleProvisioningEntity {
            return {
                attributes: { name: 'ops', realmId },
                relations: { globalPermissions, globalPermissionsDeclaredOnly: true },
            } as RoleProvisioningEntity;
        }

        it('should bind only the permissions provisioning declares', async () => {
            const undeclared = permissionRepository.seed({
                name: 'created_by_api',
                realmId: null,
                clientId: null,
            });

            await buildSynchronizer(['realm_update']).synchronize(buildDeclaredOnlyInput());

            const bound = rolePermissionRepository.getAll().map((entry) => entry.permissionId);

            expect(bound).toHaveLength(1);
            expect(bound).not.toContain(undeclared.id);
        });

        it('should still bind an undeclared permission the role names itself', async () => {
            const undeclared = permissionRepository.seed({
                name: 'created_by_api',
                realmId: null,
                clientId: null,
            });

            await buildSynchronizer([]).synchronize(buildDeclaredOnlyInput(['*', 'Created_By_API']));

            expect(rolePermissionRepository.getAll()).toEqual([
                expect.objectContaining({ permissionId: undeclared.id }),
            ]);
        });

        it('should correct the reach of an existing binding of an undeclared permission an override names', async () => {
            const role = roleRepository.seed({
                name: 'ops',
                realmId,
                clientId: null,
            });
            const undeclared = permissionRepository.seed({
                name: 'created_by_api',
                realmId: null,
                clientId: null,
            });

            rolePermissionRepository.seed({
                roleId: role.id,
                permissionId: undeclared.id,
                realmScope: 'any',
            });

            await buildSynchronizer([]).synchronize({
                strategy: { type: ProvisioningEntityStrategyType.MERGE },
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsDeclaredOnly: true,
                    globalPermissionsRealmScopeOverrides: { own: ['Created_By_API'] },
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toEqual([
                expect.objectContaining({ permissionId: undeclared.id, realmScope: 'own' }),
            ]);
        });

        it('should bind nothing through the wildcard when no declared names are known', async () => {
            await buildSynchronizer().synchronize(buildDeclaredOnlyInput());

            expect(rolePermissionRepository.getAll()).toHaveLength(0);
        });
    });

    describe('bindings a role already holds', () => {
        it('should remove the binding of an excluded permission', async () => {
            const role = roleRepository.seed({
                name: 'ops',
                realmId,
                clientId: null,
            });
            const permission = await permissionRepository.findOneBy({ name: 'realm_update' });

            rolePermissionRepository.seed({ roleId: role.id, permissionId: permission!.id });

            await synchronizer.synchronize({
                strategy: { type: ProvisioningEntityStrategyType.MERGE },
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsExcluded: ['realm_update'],
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toHaveLength(0);
        });

        it('should keep every binding when the exclusion names the wildcard', async () => {
            const role = roleRepository.seed({
                name: 'ops',
                realmId,
                clientId: null,
            });
            const permission = await permissionRepository.findOneBy({ name: 'realm_update' });

            rolePermissionRepository.seed({
                roleId: role.id,
                permissionId: permission!.id,
                realmScope: 'any',
            });

            await synchronizer.synchronize({
                strategy: { type: ProvisioningEntityStrategyType.MERGE },
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsExcluded: ['*'],
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toEqual([
                expect.objectContaining({ realmScope: 'any' }),
            ]);
        });

        it('should stamp an overridden reach on a new binding when the role declares no default', async () => {
            await synchronizer.synchronize({
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsRealmScopeOverrides: { ownOrNull: ['realm_update'] },
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toEqual([
                expect.objectContaining({ realmScope: 'ownOrNull' }),
            ]);
        });

        it('should keep the binding of an excluded permission under createOnly', async () => {
            const role = roleRepository.seed({
                name: 'ops',
                realmId,
                clientId: null,
            });
            const permission = await permissionRepository.findOneBy({ name: 'realm_update' });

            rolePermissionRepository.seed({ roleId: role.id, permissionId: permission!.id });

            await synchronizer.synchronize({
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsExcluded: ['realm_update'],
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toHaveLength(1);
        });

        it('should correct the reach of a binding an override names', async () => {
            const role = roleRepository.seed({
                name: 'ops',
                realmId,
                clientId: null,
            });
            const permission = await permissionRepository.findOneBy({ name: 'realm_update' });

            rolePermissionRepository.seed({
                roleId: role.id,
                permissionId: permission!.id,
                realmScope: 'ownOrNull',
            });

            await synchronizer.synchronize({
                strategy: { type: ProvisioningEntityStrategyType.MERGE },
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsRealmScope: 'ownOrNull',
                    globalPermissionsRealmScopeOverrides: { own: ['realm_update'] },
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toEqual([
                expect.objectContaining({ realmScope: 'own' }),
            ]);
        });

        it('should leave the reach of a binding no override names', async () => {
            const role = roleRepository.seed({
                name: 'ops',
                realmId,
                clientId: null,
            });
            const permission = await permissionRepository.findOneBy({ name: 'realm_update' });

            rolePermissionRepository.seed({
                roleId: role.id,
                permissionId: permission!.id,
                realmScope: 'any',
            });

            await synchronizer.synchronize({
                strategy: { type: ProvisioningEntityStrategyType.MERGE },
                attributes: { name: 'ops', realmId },
                relations: {
                    globalPermissions: ['*'],
                    globalPermissionsRealmScope: 'ownOrNull',
                },
            } as RoleProvisioningEntity);

            expect(rolePermissionRepository.getAll()).toEqual([
                expect.objectContaining({ realmScope: 'any' }),
            ]);
        });
    });
});
