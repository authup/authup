/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { defineEntityQuery } from 'repoly';
import { PermissionName } from '@authup/core-kit';
import type { Role, RoleAttribute } from '@authup/core-kit';
import type { ICondition } from '@rapiq/core';
import { eq } from '@rapiq/core';
import { applyQuery } from '@rapiq/adapter-memory';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ErrorCode } from '@authup/errors';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { ValidupError } from 'validup';
import { RoleAttributeService } from '../../../../../src/core/entities/role-attribute/service.ts';
import { MemoryEntityRepository } from '@repoly/memory';
import { createAllowAllActor, createDenyAllActor } from '@authup/server-test-kit';
import { createFakeRoleAttribute } from '../../../../utils/domains/index.ts';

describe('core/entities/role-attribute/service', () => {
    let repository: MemoryEntityRepository<RoleAttribute>;
    let service: RoleAttributeService;

    let roles: Map<string, {
        id: string,
        name?: string,
        realmId: string | null
    }>;

    const createRole = (realmId: string | null) => {
        const id = randomUUID();

        roles.set(id, { id, realmId });

        return id;
    };

    beforeEach(() => {
        roles = new Map();
        repository = new MemoryEntityRepository<RoleAttribute>({ defaults: { realmId: null } });
        repository.onValidateRelations((data: Record<string, any>) => {
            if (typeof data.roleId === 'string' && roles.has(data.roleId)) {
                data.role = roles.get(data.roleId);
            }
        });

        const readRole = (id: string) => ({
            name: 'some-role',
            realmId: null,
            ...roles.get(id),
            id,
        } as Role);

        service = new RoleAttributeService({
            repository,
            roleRepository: {
                findManyBy: async (where) => (where as ICondition & { value: string[] }).value.map((id) => readRole(id)),
                findOneBy: async (where) => readRole((where as { id: string }).id),
            },
        });
    });

    describe('getMany', () => {
        it('should return entities when actor has permission', async () => {
            repository.seed([
                createFakeRoleAttribute({ roleId: randomUUID() }),
            ]);

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(1);
        });

        it('should filter out entities that fail per-record permission check', async () => {
            const [, denied] = repository.seed([
                createFakeRoleAttribute({
                    name: 'allowed',
                    roleId: 'role-1',
                }),
                createFakeRoleAttribute({
                    name: 'denied',
                    roleId: 'role-2',
                }),
            ]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluateOneOf' && call.ctx.data)) {
                    return;
                }

                const role = call.ctx.data.get('attributes') as Role;

                if (role && role.id === denied.roleId) {
                    throw PermissionError.denied('test');
                }
            });

            const result = await service.getMany({}, actor);

            expect(result.data).toHaveLength(1);
            expect(result.data[0].name).toBe('allowed');
            expect(result.meta.total).toBe(2);
        });

        it('should throw when actor lacks permission', async () => {
            await expect(service.getMany({}, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('pushes a compiled conditional as WHERE and skips per-row evaluation', async () => {
            const realmId = randomUUID();

            const [inRealm, outOfRealm] = repository.seed([
                createFakeRoleAttribute({
                    name: 'in-realm',
                    realmId,
                }),
                createFakeRoleAttribute({
                    name: 'out-of-realm',
                    realmId: randomUUID(),
                }),
            ]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({
                verdict: 'conditional',
                condition: eq('realmId', realmId),
            });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            // replay the query the
            // service built over the seeded rows instead
            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, [inRealm, outOfRealm]);

            expect(applied.data.map((row) => row.id)).toEqual([inRealm.id]);

            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });

        it('returns no rows on a compiled deny', async () => {
            const seeded = repository.seed([createFakeRoleAttribute({ realmId: randomUUID() })]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({ verdict: 'deny' });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, seeded);

            expect(applied.data).toHaveLength(0);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });
    });

    describe('getOne', () => {
        it('should return entity by id', async () => {
            const entity = repository.seed(createFakeRoleAttribute());
            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.getOne('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('create', () => {
        it('should create entity and set realmId from role', async () => {
            const roleRealmId = randomUUID();
            const data = {
                name: 'new-attr',
                value: 'val',
                roleId: createRole(roleRealmId),
            };

            const result = await service.create(data, createAllowAllActor());

            expect(result.id).toBeDefined();
            expect(result.realmId).toBe(roleRealmId);
        });

        it('should never take the id or timestamps from the body on create', async () => {
            const foreign = repository.seed(createFakeRoleAttribute({
                name: 'foreign',
                value: 'kept',
                roleId: createRole(null),
            }));
            const snapshot = { ...foreign };
            const createdAt = '2000-01-01T00:00:00.000Z';

            const result = await service.create({
                id: foreign.id,
                name: 'own',
                value: 'v',
                roleId: createRole(randomUUID()),
                createdAt,
                updatedAt: createdAt,
            }, createAllowAllActor());

            expect(result.id).not.toBe(foreign.id);
            expect(result.createdAt).not.toBe(createdAt);
            expect(result.updatedAt).not.toBe(createdAt);
            expect(await repository.findOneBy({ id: foreign.id })).toEqual(snapshot);
        });

        it('should use ROLE_UPDATE permission (not a separate attribute permission)', async () => {
            const actor = createAllowAllActor();

            await service.create({
                name: 'attr',
                value: 'val',
                roleId: createRole(null),
            }, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.ROLE_UPDATE });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({
                    name: 'attr',
                    roleId: createRole(null),
                }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('evaluates ROLE_UPDATE against the role realm (denies a foreign-realm role)', async () => {
            // Simulate an own-scoped ROLE_UPDATE grant in realm-a: deny when the evaluated
            // resource realm (realmMatch) is a different realm. Before the realm context was
            // wired into create, realmMatch was absent and this neutral-passed (cross-realm leak).
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluate' && call.ctx.name === PermissionName.ROLE_UPDATE)) {
                    return;
                }

                const realm = call.ctx.data?.has(BuiltInPolicyType.REALM_MATCH) ?
                    call.ctx.data.get(BuiltInPolicyType.REALM_MATCH) :
                    undefined;

                if (typeof realm !== 'undefined' && realm !== 'realm-a') {
                    throw PermissionError.denied('realm');
                }
            });

            await expect(service.create({
                name: 'attr',
                value: 'v',
                roleId: createRole('realm-a'),
            }, actor)).resolves.toBeDefined();

            await expect(service.create({
                name: 'attr',
                value: 'v',
                roleId: createRole('realm-b'),
            }, actor)).rejects.toBeInstanceOf(PermissionError);
        });

        it('takes the realm from the loaded role, never from a role object in the body', async () => {
            const roleId = createRole('realm-b');

            const actor = createAllowAllActor();
            const result = await service.create({
                name: 'attr',
                value: 'v',
                role: { id: roleId, realmId: 'realm-a' },
            }, actor);

            expect(result.roleId).toBe(roleId);
            expect(result.realmId).toBe('realm-b');
            expect(actor.permissionEvaluator.evaluateCalls.at(-1)?.data?.get(BuiltInPolicyType.REALM_MATCH)).toBe('realm-b');
        });

        it('prefers roleId over the id of a role object', async () => {
            const roleId = createRole('realm-a');
            const otherId = createRole('realm-b');

            const result = await service.create({
                name: 'attr',
                value: 'v',
                roleId,
                role: { id: otherId, realmId: 'realm-b' },
            }, createAllowAllActor());

            expect(result.roleId).toBe(roleId);
            expect(result.realmId).toBe('realm-a');
        });

        it('refuses a body naming no role', async () => {
            await expect(service.create({
                name: 'attr',
                value: 'v',
                role: { realmId: 'realm-a' },
            }, createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });
    });

    describe('update', () => {
        it('should update an existing attribute', async () => {
            const entity = repository.seed(createFakeRoleAttribute({
                name: 'old',
                value: 'old-val',
            }));

            const result = await service.update(entity.id, { value: 'new-val' }, createAllowAllActor());

            expect(result.value).toBe('new-val');
        });

        it('should keep the route row id and owner when the body names another', async () => {
            const roleId = createRole('realm-a');
            const entity = repository.seed(createFakeRoleAttribute({
                name: 'own',
                value: 'v',
                roleId,
                realmId: 'realm-a',
            } as Partial<RoleAttribute>));
            const foreign = repository.seed(createFakeRoleAttribute({
                name: 'foreign',
                value: 'kept',
                roleId: createRole(null),
            }));
            const snapshot = { ...foreign };
            const createdAt = '2000-01-01T00:00:00.000Z';

            const { id } = entity;
            const result = await service.update(id, {
                id: foreign.id,
                value: 'new',
                createdAt,
            }, createAllowAllActor());

            expect(result.id).toBe(id);
            expect(result.roleId).toBe(roleId);
            expect(result.realmId).toBe('realm-a');
            expect(result.value).toBe('new');
            expect(result.createdAt).not.toBe(createdAt);
            expect(await repository.findOneBy({ id: foreign.id })).toEqual(snapshot);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update('non-existent-id', { value: 'x' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('evaluates ROLE_UPDATE against the attribute realm (denies a foreign-realm attribute)', async () => {
            const entity = repository.seed(createFakeRoleAttribute({ realmId: 'realm-b' } as Partial<RoleAttribute>));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluate' && call.ctx.name === PermissionName.ROLE_UPDATE)) {
                    return;
                }

                const realm = call.ctx.data?.has(BuiltInPolicyType.REALM_MATCH) ?
                    call.ctx.data.get(BuiltInPolicyType.REALM_MATCH) :
                    undefined;

                if (typeof realm !== 'undefined' && realm !== 'realm-a') {
                    throw PermissionError.denied('realm');
                }
            });

            await expect(
                service.update(entity.id, { value: 'x' }, actor),
            ).rejects.toBeInstanceOf(PermissionError);
        });

        it('ignores a caller-supplied realmId (realm stays role-derived, no gate bypass)', async () => {
            const entity = repository.seed(createFakeRoleAttribute({ realmId: 'realm-b' } as Partial<RoleAttribute>));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluate' && call.ctx.name === PermissionName.ROLE_UPDATE)) {
                    return;
                }

                const realm = call.ctx.data?.has(BuiltInPolicyType.REALM_MATCH) ?
                    call.ctx.data.get(BuiltInPolicyType.REALM_MATCH) :
                    undefined;

                if (typeof realm !== 'undefined' && realm !== 'realm-a') {
                    throw PermissionError.denied('realm');
                }
            });

            // The actor tries to gate the write against their own realm by supplying realmId;
            // it must be ignored, so the evaluation still runs against the role realm (realm-b).
            await expect(
                service.update(entity.id, { value: 'x', realmId: 'realm-a' }, actor),
            ).rejects.toBeInstanceOf(PermissionError);
        });

        it('treats the owner role as immutable (ignores reassignment; realm stays original)', async () => {
            const entity = repository.seed(createFakeRoleAttribute({
                roleId: 'role-original',
                realmId: 'realm-a',
            } as Partial<RoleAttribute>));
            const actor = createAllowAllActor();
            let gatedRealm: unknown;

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'evaluate' && call.ctx.name === PermissionName.ROLE_UPDATE) {
                    gatedRealm = call.ctx.data?.has(BuiltInPolicyType.REALM_MATCH) ?
                        call.ctx.data.get(BuiltInPolicyType.REALM_MATCH) :
                        undefined;
                }
            });

            // An attempt to reassign to a realm-b role must be ignored: the write is gated
            // against — and persists — the ORIGINAL role realm (realm-a), never the attempted one.
            const result = await service.update(
                entity.id,
                {
                    value: 'x',
                    roleId: 'role-other',
                    role: { realmId: 'realm-b' },
                },
                actor,
            );

            expect(gatedRealm).toBe('realm-a');
            expect(result.realmId).toBe('realm-a');
            expect(result.roleId).toBe('role-original');
        });
    });

    describe('name and value shape', () => {
        it.each([
            ['an array', ['name']],
            ['a number', 1],
            ['an object', { name: 'name' }],
            ['null', null],
            ['an empty string', ' '.repeat(3)],
            ['an overlong string', 'a'.repeat(256)],
        ])('should refuse %s as the name on create', async (_label, name) => {
            await expect(service.create({
                name,
                value: 'v',
                roleId: createRole(null),
            }, createAllowAllActor())).rejects.toBeInstanceOf(ValidupError);

            expect(repository.getAll()).toHaveLength(0);
        });

        it('should refuse a missing name on create', async () => {
            await expect(service.create({ value: 'v', roleId: createRole(null) }, createAllowAllActor()))
                .rejects.toBeInstanceOf(ValidupError);
        });

        it('should store the trimmed name', async () => {
            const result = await service.create({
                name: '  label ',
                value: 'v',
                roleId: createRole(null),
            }, createAllowAllActor());

            expect(result.name).toBe('label');
        });

        it.each([
            ['an array', ['name']],
            ['null', null],
            ['a number', 1],
        ])('should refuse %s as the name on update', async (_label, name) => {
            const entity = repository.seed(createFakeRoleAttribute({ name: 'own', value: 'v' }));
            const snapshot = { ...entity };

            await expect(service.update(entity.id, { name }, createAllowAllActor()))
                .rejects.toBeInstanceOf(ValidupError);

            expect(await repository.findOneBy({ id: entity.id })).toEqual(snapshot);
        });

        it('should refuse null as the value', async () => {
            await expect(service.create({
                name: 'attr',
                value: null,
                roleId: createRole(null),
            }, createAllowAllActor())).rejects.toBeInstanceOf(ValidupError);
        });

        it.each([
            ['a string', 'v'],
            ['a number', 1],
            ['a boolean', false],
            ['an array', ['a', 'b']],
            ['an object', { a: 1 }],
        ])('should keep accepting %s as the value', async (_label, value) => {
            const result = await service.create({
                name: 'attr',
                value,
                roleId: createRole(null),
            }, createAllowAllActor());

            expect(result.value).toEqual(value);

            await expect(service.update(result.id, { value }, createAllowAllActor()))
                .resolves.toMatchObject({ value });
        });
    });

    describe('a grant policy written against the role', () => {
        it('should refuse every write and read of a role the policy excludes', async () => {
            const roleId = createRole(null);

            roles.set(roleId, {
                id: roleId,
                name: 'protected',
                realmId: null,
            });

            const entity = repository.seed(createFakeRoleAttribute({ name: 'tier', roleId }));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.ctx.data?.get<Partial<Role>>(BuiltInPolicyType.ATTRIBUTES)?.name === 'protected') {
                    throw PermissionError.denied('protected role');
                }
            });

            await expect(service.create({
                name: 'tier',
                value: 'x',
                roleId,
            }, actor)).rejects.toBeInstanceOf(PermissionError);
            await expect(service.update(entity.id, { value: 'x' }, actor)).rejects.toBeInstanceOf(PermissionError);
            await expect(service.delete(entity.id, actor)).rejects.toBeInstanceOf(PermissionError);
            await expect(service.getOne(entity.id, actor)).rejects.toBeInstanceOf(PermissionError);
            expect((await service.getMany({}, actor)).data).toHaveLength(0);
        });
    });

    describe('update reach (#3654)', () => {
        const restrict = () => {
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluate' && call.ctx.name === PermissionName.ROLE_UPDATE)) {
                    return;
                }

                const record : { attributes?: Record<string, unknown> } = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) ?? {};
                const hasForeignAttribute = Object.keys(record.attributes ?? {}).some((key) => !key.startsWith('team-'));

                if (hasForeignAttribute) {
                    throw PermissionError.denied('reach');
                }
            });

            return actor;
        };

        it('should refuse moving an unreachable attribute into reach', async () => {
            const entity = repository.seed(createFakeRoleAttribute({ name: 'other-attr' }));

            await expect(
                service.update(entity.id, { name: 'team-attr' }, restrict()),
            ).rejects.toBeInstanceOf(PermissionError);
        });

        it('should allow updating a reachable attribute that stays reachable', async () => {
            const entity = repository.seed(createFakeRoleAttribute({ name: 'team-attr' }));

            const result = await service.update(entity.id, { value: 'x' }, restrict());

            expect(result.value).toBe('x');
        });

        it('should refuse moving a reachable attribute out of reach', async () => {
            const entity = repository.seed(createFakeRoleAttribute({ name: 'team-attr' }));

            await expect(
                service.update(entity.id, { name: 'other-attr' }, restrict()),
            ).rejects.toBeInstanceOf(PermissionError);
        });
    });

    describe('delete', () => {
        it('should delete an existing attribute', async () => {
            const entity = repository.seed(createFakeRoleAttribute());

            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should use ROLE_UPDATE permission for deletion', async () => {
            const entity = repository.seed(createFakeRoleAttribute());

            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.ROLE_UPDATE });
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.delete('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });
});
