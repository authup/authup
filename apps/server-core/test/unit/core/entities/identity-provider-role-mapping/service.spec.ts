/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { PermissionName } from '@authup/core-kit';
import type { IdentityProviderRoleMapping, Role } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { ErrorCode } from '@authup/errors';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { IdentityProviderRoleMappingService } from '../../../../../src/core/entities/identity-provider-role-mapping/service.ts';
import { MemoryEntityRepository } from '@repoly/memory';
import { createAllowAllActor, createDenyAllActor, createMasterRealmActor } from '@authup/server-test-kit';
import { FakeIdentityPermissionProvider } from '../../helpers/fake-identity-permission-provider.ts';
import { readEvaluatedRecordRealms } from '../../helpers/record-realm.ts';

describe('core/entities/identity-provider-role-mapping/service', () => {
    let repository: MemoryEntityRepository<IdentityProviderRoleMapping>;
    let roleRepository: MemoryEntityRepository<Role>;
    let identityPermissionProvider: FakeIdentityPermissionProvider;
    let service: IdentityProviderRoleMappingService;

    const providerRealmIdDefault = randomUUID();

    beforeEach(() => {
        // a stored junction row always carries its owner realm column, and a
        // create stamps it from the join-loaded owner
        repository = new MemoryEntityRepository<IdentityProviderRoleMapping>({ defaults: { providerRealmId: providerRealmIdDefault } });
        repository.onValidateRelations((data: any) => {
            data.provider = { realmId: providerRealmIdDefault };
        });
        roleRepository = new MemoryEntityRepository<Role>();
        identityPermissionProvider = new FakeIdentityPermissionProvider();
        service = new IdentityProviderRoleMappingService({
            repository,
            roleRepository,
            identityPermissionProvider,
        });
    });

    describe('getMany', () => {
        it('should call preEvaluateOneOf with correct permissions', async () => {
            const actor = createAllowAllActor();

            await service.getMany({}, actor);
            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toContainEqual({
                name: [
                    PermissionName.IDENTITY_PROVIDER_ROLE_READ,
                    PermissionName.IDENTITY_PROVIDER_READ,
                    PermissionName.IDENTITY_PROVIDER_UPDATE,
                    PermissionName.IDENTITY_PROVIDER_DELETE,
                ],
            });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(service.getMany({}, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('getOne', () => {
        it('should return entity by id', async () => {
            const entity = repository.seed({});
            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.getOne('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('create', () => {
        it('should create entity and propagate realm ids', async () => {
            const realmId = randomUUID();

            repository.onValidateRelations((data: any) => {
                data.provider = { realmId };
                data.role = { realmId, clientId: null };
            });

            const data = {
                providerId: randomUUID(),
                roleId: randomUUID(),
            };

            const result = await service.create(data, createMasterRealmActor());

            expect(result.id).toBeDefined();
            expect(result.providerRealmId).toBe(realmId);
            expect(result.roleRealmId).toBe(realmId);
        });

        it('should run the superset check with the actor\'s evaluator', async () => {
            repository.onValidateRelations((data: any) => {
                data.provider = { realmId: null };
                data.role = { realmId: null, clientId: null };
            });

            const actor = createMasterRealmActor();

            await service.create({
                providerId: randomUUID(),
                roleId: randomUUID(),
            }, actor);

            expect(identityPermissionProvider.supersetActors).toEqual([
                expect.objectContaining({ permissionEvaluator: actor.permissionEvaluator }),
            ]);
        });

        it('should call preEvaluate with IDENTITY_PROVIDER_ROLE_CREATE', async () => {
            repository.onValidateRelations((data: any) => {
                data.provider = { realmId: null };
                data.role = { realmId: null, clientId: null };
            });

            const actor = createAllowAllActor();

            await service.create({
                providerId: randomUUID(),
                roleId: randomUUID(),
            }, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.IDENTITY_PROVIDER_ROLE_CREATE });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({
                    providerId: randomUUID(),
                    roleId: randomUUID(),
                }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should throw ConflictError on duplicate providerId + roleId', async () => {
            const providerId = randomUUID();
            const roleId = randomUUID();

            repository.onValidateRelations((data: any) => {
                data.provider = { realmId: null };
                data.role = { realmId: null, clientId: null };
            });

            repository.seed({ providerId, roleId });

            await expect(
                service.create({
                    providerId,
                    roleId,
                }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });
        });

        it('should throw BadRequestError when provider and role are in different realms', async () => {
            const providerRealmId = randomUUID();
            const roleRealmId = randomUUID();

            repository.onValidateRelations((data: any) => {
                data.provider = { realmId: providerRealmId };
                data.role = { realmId: roleRealmId, clientId: null };
            });

            await expect(
                service.create({
                    providerId: randomUUID(),
                    roleId: randomUUID(),
                }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should throw validation error when providerId is missing', async () => {
            await expect(
                service.create({ roleId: randomUUID() }, createAllowAllActor()),
            ).rejects.toThrow(/providerId/);
        });

        it('should throw validation error when roleId is missing', async () => {
            await expect(
                service.create({ providerId: randomUUID() }, createAllowAllActor()),
            ).rejects.toThrow(/roleId/);
        });

        it('should throw validation error when providerId is not a valid UUID', async () => {
            await expect(
                service.create({ providerId: 'not-a-uuid', roleId: randomUUID() }, createAllowAllActor()),
            ).rejects.toThrow(/providerId/);
        });

        it('should throw ForbiddenError when superset check fails', async () => {
            const realmId = randomUUID();

            repository.onValidateRelations((data: any) => {
                data.provider = { realmId };
                data.role = { realmId, clientId: null };
            });

            identityPermissionProvider.setSuperset(false);

            await expect(
                service.create({
                    providerId: randomUUID(),
                    roleId: randomUUID(),
                }, createMasterRealmActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('update reach (#3654)', () => {
        const restrict = () => {
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluate' || call.ctx.name !== PermissionName.IDENTITY_PROVIDER_ROLE_UPDATE) {
                    return;
                }

                const attributes = call.ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

                if (attributes.name !== 'reachable') {
                    throw PermissionError.denied('test');
                }
            });

            return actor;
        };

        it('should evaluate the stored and the updated row in the owner realm', async () => {
            const ownerRealmId = randomUUID();
            const entity = repository.seed({
                providerRealmId: ownerRealmId,
                roleRealmId: randomUUID(),
                providerId: randomUUID(),
                roleId: randomUUID(),
                name: 'reachable',
            });
            const actor = createAllowAllActor();

            await service.update(entity.id, { value: 'changed' }, actor);
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.IDENTITY_PROVIDER_ROLE_UPDATE))
                .toEqual([ownerRealmId, ownerRealmId]);
        });

        it('should refuse moving an unreachable row into reach', async () => {
            const entity = repository.seed({
                providerId: randomUUID(),
                roleId: randomUUID(),
                name: 'other',
            });

            await expect(service.update(entity.id, { name: 'reachable' }, restrict())).rejects.toBeInstanceOf(PermissionError);
        });

        it('should allow updating a row that stays in reach', async () => {
            const entity = repository.seed({
                providerId: randomUUID(),
                roleId: randomUUID(),
                name: 'reachable',
            });

            await expect(service.update(entity.id, { value: 'changed' }, restrict())).resolves.toBeDefined();
        });

        it('should refuse moving a reachable row out of reach', async () => {
            const entity = repository.seed({
                providerId: randomUUID(),
                roleId: randomUUID(),
                name: 'reachable',
            });

            await expect(service.update(entity.id, { name: 'other' }, restrict())).rejects.toBeInstanceOf(PermissionError);
        });
    });

    describe('update', () => {
        it('should update optional fields', async () => {
            const entity = repository.seed({
                providerId: randomUUID(),
                roleId: randomUUID(),
                name: 'old-name',
                value: 'old-value',
            });

            const result = await service.update(entity.id, { name: 'new-name', value: 'new-value' }, createAllowAllActor());

            expect(result.name).toBe('new-name');
            expect(result.value).toBe('new-value');
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update('non-existent-id', { name: 'test' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should call preEvaluate with IDENTITY_PROVIDER_ROLE_UPDATE', async () => {
            const entity = repository.seed({ providerId: randomUUID(), roleId: randomUUID() });
            const actor = createAllowAllActor();

            await service.update(entity.id, { name: 'test' }, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.IDENTITY_PROVIDER_ROLE_UPDATE });
        });

        it('should throw when actor lacks permission', async () => {
            const entity = repository.seed({});

            await expect(
                service.update(entity.id, { name: 'test' }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('re-checks role ownership on update and blocks when the superset check fails (#3166)', async () => {
            const roleId = randomUUID();

            roleRepository.seed({ id: roleId, clientId: null } as Partial<Role>);

            const entity = repository.seed({
                providerId: randomUUID(),
                roleId,
                name: 'old',
            });

            identityPermissionProvider.setSuperset(false);

            await expect(
                service.update(entity.id, { value: '.*' }, createMasterRealmActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('allows the update when the actor still owns the role', async () => {
            const roleId = randomUUID();

            roleRepository.seed({ id: roleId, clientId: null } as Partial<Role>);

            const entity = repository.seed({
                providerId: randomUUID(),
                roleId,
                name: 'old',
            });

            identityPermissionProvider.setSuperset(true);

            const result = await service.update(entity.id, { name: 'new' }, createMasterRealmActor());

            expect(result.name).toBe('new');
        });

        it('should not allow changing providerId or roleId', async () => {
            const originalProviderId = randomUUID();
            const originalRoleId = randomUUID();
            const entity = repository.seed({
                providerId: originalProviderId,
                roleId: originalRoleId,
            });

            const result = await service.update(
                entity.id,
                {
                    providerId: randomUUID(),
                    roleId: randomUUID(),
                    name: 'updated',
                },
                createAllowAllActor(),
            );

            expect(result.providerId).toBe(originalProviderId);
            expect(result.roleId).toBe(originalRoleId);
        });
    });

    describe('delete', () => {
        it('should delete an existing entity', async () => {
            const entity = repository.seed({});
            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.delete('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should call preEvaluate with IDENTITY_PROVIDER_ROLE_DELETE', async () => {
            const entity = repository.seed({});
            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.IDENTITY_PROVIDER_ROLE_DELETE });
        });
    });
});
