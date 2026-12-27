/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { DecisionStrategy } from '@authup/kit';
import { randomUUID } from 'node:crypto';
import { AttributeKind, defineEntityQuery } from 'repoly';
import { EntityType, PermissionName, ROLE_ADMIN_NAME } from '@authup/core-kit';
import type { Role } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ErrorCode } from '@authup/errors';
import { applyQuery } from '@rapiq/adapter-memory';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { roleSchema } from '../../../../../src/core/entities/role/schema.ts';
import { RoleService } from '../../../../../src/core/entities/role/service.ts';
import { decodeQuery, readDefaultFieldNames } from '../../../../../src/core/query/index.ts';
import { FakeClientRepository } from '../client/fake-repository.ts';
import { FakePathRepository } from '../path/fake-repository.ts';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { createClientMatchActor, readEvaluatedRecordRealms } from '../../helpers/index.ts';
import { FakeRoleRepository } from './fake-repository.ts';
import { ROLE_ATTRIBUTE_STORE } from '../../../../../src/app/modules/database/repositories/attribute/store.ts';
import { createAttributeRow, replayWithAttributeRows } from '../../helpers/attribute-rows.ts';
import {
    createAllowAllActor,
    createDenyAllActor,
    createMasterRealmActor,
    createNonMasterRealmActor,
} from '@authup/server-test-kit';
import { createFakePath, createFakeRole } from '../../../../utils/domains/index.ts';

describe('core/entities/role/service', () => {
    let repository: FakeRoleRepository;
    let realmRepository: FakeRealmRepository;
    let pathRepository: FakePathRepository;
    let service: RoleService;

    beforeEach(() => {
        repository = new FakeRoleRepository();
        realmRepository = new FakeRealmRepository();
        pathRepository = new FakePathRepository();
        service = new RoleService({
            repository,
            realmRepository,
            clientRepository: new FakeClientRepository(),
            pathRepository,
        });
    });

    describe('getMany', () => {
        it('should return entities when actor has permission', async () => {
            repository.seed([
                createFakeRole(),
                createFakeRole(),
            ]);

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(2);
            expect(result.meta.total).toBe(2);
        });

        it('should evaluate the whole row of a projected read and answer the projection', async () => {
            repository.seed([createFakeRole({
                name: 'projected',
                displayName: 'Projected',
                realmId: randomUUID(),
            })]);

            const actor = createAllowAllActor();
            const evaluated: Record<string, any>[] = [];

            actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                if (method === 'evaluateOneOf') {
                    evaluated.push({ ...ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES) });
                }
            });

            const spy = vi.spyOn(repository, 'findMany');

            const result = await service.getMany({ fields: 'id,description' }, actor);

            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const loaded = query.fields.value.map((field) => field.name);

            expect([...loaded].sort()).toEqual([...readDefaultFieldNames(roleSchema)!].sort());

            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(1);

            const data = actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!;

            expect(evaluated).toHaveLength(1);
            expect(evaluated[0]).toHaveProperty('name', 'projected');
            expect(evaluated[0]).toHaveProperty('displayName', 'Projected');
            // what the read asks for: the projection and the columns the schema forces
            expect([...data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES)].sort())
                .toEqual(['clientId', 'description', 'id', 'realmId']);

            expect(result.data).toHaveLength(1);
            expect(Object.keys(result.data[0]!).sort()).toEqual(['description', 'id', 'realmId']);
        });

        it('should name every column of an unprojected read', async () => {
            const [role] = repository.seed([createFakeRole({ realmId: randomUUID() })]);
            const actor = createAllowAllActor();

            const result = await service.getMany({}, actor);

            const data = actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!;

            expect([...data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES)].sort())
                .toEqual([...readDefaultFieldNames(roleSchema)!].sort());
            expect(result.data[0]).toEqual(role);
        });

        it('should answer the candidate total on every page of a per-row read', async () => {
            const roles = repository.seed([
                createFakeRole({ realmId: randomUUID() }),
                createFakeRole({ realmId: randomUUID() }),
                createFakeRole({ realmId: randomUUID() }),
                createFakeRole({ realmId: randomUUID() }),
            ]);
            const denied = new Set([roles[0]!.id, roles[1]!.id]);

            vi.spyOn(repository, 'findMany').mockImplementation(async (input) => {
                const query = defineEntityQuery(input);
                const offset = query.pagination?.offset ?? 0;
                const limit = query.pagination?.limit ?? roles.length;

                return {
                    data: roles.slice(offset, offset + limit),
                    meta: {
                        total: roles.length,
                        offset,
                        limit,
                    },
                };
            });

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                if (method !== 'evaluateOneOf') {
                    return;
                }

                const row = ctx.data!.get<Role>(BuiltInPolicyType.ATTRIBUTES);

                if (row && denied.has(row.id)) {
                    throw PermissionError.denied('test');
                }
            });

            const first = await service.getMany({ page: { limit: 2, offset: 0 } }, actor);

            expect(first.data).toEqual([]);
            expect(first.meta.total).toBe(4);

            const second = await service.getMany({ page: { limit: 2, offset: 2 } }, actor);

            expect(second.data.map((role) => role.id)).toEqual([roles[2]!.id, roles[3]!.id]);
            expect(second.meta.total).toBe(4);
        });

        it('should keep the projection of a read the reach decides', async () => {
            repository.seed([createFakeRole({ realmId: randomUUID() })]);

            const actor = createAllowAllActor();

            actor.permissionEvaluator.setCompileResult({ verdict: 'allow' });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({ fields: 'id,description' }, actor);

            expect(defineEntityQuery(spy.mock.calls[0]![0]).fields.value.map((field) => field.name)).toEqual(['id', 'description', 'realmId', 'clientId']);
        });

        it('should call preCheckOneOf with read/update/delete permissions', async () => {
            const actor = createAllowAllActor();

            await service.getMany({}, actor);

            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toContainEqual({
                name: [
                    PermissionName.ROLE_READ,
                    PermissionName.ROLE_UPDATE,
                    PermissionName.ROLE_DELETE,
                ],
            });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.getMany({}, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('getMany replayed over attribute rows', () => {
        let admin: Role;
        let editor: Role;
        let rows: ReturnType<typeof createAttributeRow>[];

        beforeEach(() => {
            [admin, editor] = repository.seed([
                createFakeRole({ name: 'admin' }),
                createFakeRole({ name: 'editor' }),
                createFakeRole({ name: 'viewer' }),
            ]);

            rows = [
                createAttributeRow(ROLE_ATTRIBUTE_STORE, admin.id, 'department', 'Engineering'),
                createAttributeRow(ROLE_ATTRIBUTE_STORE, admin.id, 'app.theme', 'dark'),
                // the role store serves no property: an internal row stays invisible
                createAttributeRow(ROLE_ATTRIBUTE_STORE, editor.id, 'department', 'engineering', AttributeKind.INTERNAL),
            ];
        });

        async function replay(input: Record<string, any>) {
            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany(input, createAllowAllActor());

            return replayWithAttributeRows(defineEntityQuery(spy.mock.lastCall![0]), repository.getAll(), {
                schema: EntityType.ROLE,
                store: ROLE_ATTRIBUTE_STORE,
                rows,
            });
        }

        function names(output: { data: Role[] }) {
            return output.data.map((row) => row.name).sort();
        }

        it('should match a custom attribute and never an internal row of the same name', async () => {
            expect(names(await replay({ filter: { 'attributes.department': 'engineering' } }))).toEqual(['admin']);
        });

        it('should match a literal dotted key', async () => {
            expect(names(await replay({ filter: { 'attributes.app.theme': 'DARK' } }))).toEqual(['admin']);
        });

        it('should answer a missing key with no match and mount nothing for it', async () => {
            expect(names(await replay({ filter: { 'attributes.unknown': 'x' } }))).toEqual([]);

            const output = await replay({ fields: ['+attributes.department'] });
            const byName = Object.fromEntries(output.data.map((row) => [row.name, row]));

            expect(byName.admin!.attributes).toEqual({ department: 'Engineering' });
            expect(byName.editor!.attributes).toEqual({});
        });
    });

    describe('getOne', () => {
        it('should return entity by id', async () => {
            const entity = repository.seed(createFakeRole({ name: 'test-role' }));

            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
            expect(result.name).toBe('test-role');
        });

        it('should return entity by name', async () => {
            const entity = repository.seed(createFakeRole({ name: 'test-role' }));

            const result = await service.getOne('test-role', createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.getOne('non-existent-id', createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw when actor lacks permission', async () => {
            repository.seed([createFakeRole({ name: 'test-role' })]);

            await expect(
                service.getOne('test-role', createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('create', () => {
        it('should create a role with valid data', async () => {
            const result = await service.create(
                { name: 'new-role' },
                createAllowAllActor(),
            );

            expect(result.id).toBeDefined();
            expect(result.name).toBe('new-role');
        });

        it('should call preCheck with ROLE_CREATE permission', async () => {
            const actor = createAllowAllActor();

            await service.create({ name: 'new-role' }, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.ROLE_CREATE });
        });

        it('should call check with ROLE_CREATE and PolicyData on create', async () => {
            const actor = createAllowAllActor();

            await service.create({ name: 'policy-role' }, actor);

            expect(actor.permissionEvaluator.evaluateCalls).toContainEqual(
                expect.objectContaining({
                    name: PermissionName.ROLE_CREATE,
                    data: expect.anything(),
                }),
            );
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({ name: 'new-role' }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should reject invalid name (too short)', async () => {
            await expect(
                service.create({ name: 'ab' }, createAllowAllActor()),
            ).rejects.toThrow(/name/i);
        });

        it('should persist the entity in the repository', async () => {
            const result = await service.create(
                { name: 'persisted-role' },
                createAllowAllActor(),
            );

            const found = await repository.findOneById(result.id);

            expect(found).not.toBeNull();
            expect(found!.name).toBe('persisted-role');
        });
    });

    describe('update', () => {
        it('should update an existing role', async () => {
            const entity = repository.seed(createFakeRole({ name: 'old-name' }));

            const result = await service.update(entity.id, { name: 'new-name' }, createAllowAllActor());

            expect(result.id).toBe(entity.id);
            expect(result.name).toBe('new-name');
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update('non-existent-id', { name: 'new-name' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should call preCheck with ROLE_UPDATE permission', async () => {
            const entity = repository.seed(createFakeRole({ name: 'old-name' }));

            const actor = createAllowAllActor();

            await service.update(entity.id, { name: 'new-name' }, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.ROLE_UPDATE });
        });
    });

    describe('update reach (#3654)', () => {
        const restrict = () => {
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluate' && call.ctx.name === PermissionName.ROLE_UPDATE)) {
                    return;
                }

                const attributes = call.ctx.data?.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

                if (!attributes || !`${attributes.name}`.startsWith('team-')) {
                    throw PermissionError.denied('reach');
                }
            });

            return actor;
        };

        it('should evaluate the stored and the updated row in the role\'s realm', async () => {
            const realmId = randomUUID();
            const entity = repository.seed(createFakeRole({ name: 'team-role', realmId }));
            const actor = createAllowAllActor();

            await service.update(entity.id, { name: 'team-renamed' }, actor);
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.ROLE_UPDATE))
                .toEqual([realmId, realmId]);
        });

        it('should refuse moving an unreachable role into reach', async () => {
            const entity = repository.seed(createFakeRole({ name: 'other-role' }));

            await expect(
                service.update(entity.id, { name: 'team-role' }, restrict()),
            ).rejects.toBeInstanceOf(PermissionError);
        });

        it('should allow updating a reachable role that stays reachable', async () => {
            const entity = repository.seed(createFakeRole({ name: 'team-role' }));

            const result = await service.update(entity.id, { name: 'team-renamed' }, restrict());

            expect(result.name).toBe('team-renamed');
        });

        it('should refuse moving a reachable role out of reach', async () => {
            const entity = repository.seed(createFakeRole({ name: 'team-role' }));

            await expect(
                service.update(entity.id, { name: 'other-role' }, restrict()),
            ).rejects.toBeInstanceOf(PermissionError);
        });
    });

    describe('save (upsert)', () => {
        it('should create when entity not found', async () => {
            const {
                entity,
                created,
            } = await service.save(
                undefined,
                { name: 'upserted-role' },
                createAllowAllActor(),
            );

            expect(created).toBe(true);
            expect(entity.name).toBe('upserted-role');
        });

        it('should update when entity found by id', async () => {
            const seeded = repository.seed(createFakeRole({ name: 'old-name' }));

            const {
                entity,
                created,
            } = await service.save(
                seeded.id,
                { name: 'updated-name' },
                createAllowAllActor(),
            );

            expect(created).toBe(false);
            expect(entity.name).toBe('updated-name');
        });

        it('should update when entity found by name', async () => {
            repository.seed([createFakeRole({ name: 'find-by-name' })]);

            const {
                entity,
                created,
            } = await service.save(
                'find-by-name',
                { description: 'updated' },
                createAllowAllActor(),
            );

            expect(created).toBe(false);
            expect(entity.description).toBe('updated');
        });

        it('should throw NotFoundError with updateOnly when entity missing', async () => {
            await expect(
                service.save('non-existent-id', { name: 'test' }, createAllowAllActor(), { updateOnly: true }),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw NotFoundError with updateOnly and no idOrName', async () => {
            await expect(
                service.save(undefined, { name: 'test' }, createAllowAllActor(), { updateOnly: true }),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('realm defaulting', () => {
        it('should create a global row when realmId is absent', async () => {
            const result = await service.create({ name: 'role-no-realm' }, createNonMasterRealmActor(randomUUID()));

            expect(result.realmId).toBeNull();
        });

        it('should treat realmId: null like an absent realmId', async () => {
            const actor = createMasterRealmActor();

            const absent = await service.create({ name: 'role-absent' }, actor);
            const explicit = await service.create({ name: 'role-explicit', realmId: null }, actor);

            expect(absent.realmId).toBeNull();
            expect(explicit.realmId).toBeNull();
        });

        it('should evaluate the create gate against the global realm when realmId is absent', async () => {
            const actor = createMasterRealmActor();

            await service.create({ name: 'role-gated' }, actor);

            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.ROLE_CREATE).at(-1)).toBeNull();
        });

        it('should upsert a global row by name when realmId is absent', async () => {
            const actor = createMasterRealmActor();

            const first = await service.save('upsert-role', { name: 'upsert-role' }, actor);

            expect(first.created).toBe(true);
            expect(first.entity.realmId).toBeNull();

            const second = await service.save('upsert-role', { name: 'upsert-role' }, actor);

            expect(second.created).toBe(false);
            expect(second.entity.id).toBe(first.entity.id);
        });

        it('should not override explicit realmId', async () => {
            const explicitRealmId = randomUUID();
            const realm = {
                id: explicitRealmId,
                name: 'explicit-realm',
                displayName: null,
                description: null,
                builtIn: false,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };

            realmRepository.seed([realm]);

            const actor = createNonMasterRealmActor();

            const result = await service.create(
                {
                    name: 'explicit-realm-role',
                    realmId: explicitRealmId,
                },
                actor,
            );

            expect(result.realmId).toBe(explicitRealmId);
        });

        it('should preserve realmId: null when explicitly provided on create', async () => {
            const actor = createNonMasterRealmActor();

            const result = await service.create(
                {
                    name: 'global-role',
                    realmId: null,
                },
                actor,
            );

            expect(result.realmId).toBeNull();
        });
        describe('owning client', () => {
            const clientId = randomUUID();
            const clientRealmId = randomUUID();

            beforeEach(() => {
                repository.onValidateRelations((input) => {
                    if (input.clientId === clientId) {
                        input.client = { id: clientId, realmId: clientRealmId } as Role['client'];
                    }
                });
            });

            it('should take the client realm when realmId is absent', async () => {
                const actor = createMasterRealmActor();

                const result = await service.create({ name: 'role-client-owned', clientId }, actor);

                expect(result.realmId).toBe(clientRealmId);
                expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.ROLE_CREATE).at(-1)).toBe(clientRealmId);
            });

            it('should take the client realm when realmId is null', async () => {
                const result = await service.create(
                    {
                        name: 'role-client-null',
                        clientId,
                        realmId: null,
                    },
                    createMasterRealmActor(),
                );

                expect(result.realmId).toBe(clientRealmId);
            });

            it('should accept the client realm when given', async () => {
                const result = await service.create(
                    {
                        name: 'role-client-match',
                        clientId,
                        realmId: clientRealmId,
                    },
                    createMasterRealmActor(),
                );

                expect(result.realmId).toBe(clientRealmId);
            });

            it('should refuse a realm other than the client realm', async () => {
                await expect(service.create(
                    {
                        name: 'role-client-mismatch',
                        clientId,
                        realmId: randomUUID(),
                    },
                    createMasterRealmActor(),
                )).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
            });
        });
    });

    describe('delete', () => {
        it('should delete an existing role', async () => {
            const entity = repository.seed(createFakeRole({ name: 'deletable-role' }));

            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);

            const found = await repository.findOneById(entity.id);

            expect(found).toBeNull();
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.delete('non-existent-id', createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw when actor lacks permission', async () => {
            const entity = repository.seed(createFakeRole());

            await expect(
                service.delete(entity.id, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should call preCheck with ROLE_DELETE permission', async () => {
            const entity = repository.seed(createFakeRole());

            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.ROLE_DELETE });
        });

        it('should prevent deletion of the admin role', async () => {
            const entity = repository.seed(createFakeRole({ name: ROLE_ADMIN_NAME }));

            await expect(
                service.delete(entity.id, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should preserve entity id after removal', async () => {
            const entity = repository.seed(createFakeRole());

            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });
    });

    describe('save by name scoped to a realm', () => {
        async function seedPair() {
            const master = await realmRepository.resolve(undefined, true);
            const seedEntity = (name: string, realmId: string | null) => repository.seed(createFakeRole({ name, realmId }));
            // the realm row comes first, so an unscoped lookup would find it
            const scoped = seedEntity('name-scoped', master.id);
            const global = seedEntity('name-scoped', null);

            return {
                master,
                global,
                scoped,
            };
        }

        it('should address the global row when realmId is absent', async () => {
            const { global, scoped } = await seedPair();

            const { entity, created } = await service.save('name-scoped', { description: 'changed' }, createAllowAllActor());

            expect(created).toBe(false);
            expect(entity.id).toBe(global.id);
            expect(scoped.description).not.toBe('changed');
        });

        it('should address the global row when realmId is null', async () => {
            const { global } = await seedPair();

            const { entity } = await service.save('name-scoped', { description: 'changed', realmId: null }, createAllowAllActor());

            expect(entity.id).toBe(global.id);
        });

        it('should address the realm row when realmId is given', async () => {
            const { master, scoped } = await seedPair();

            const { entity } = await service.save('name-scoped', { description: 'changed', realmId: master.name }, createAllowAllActor());

            expect(entity.id).toBe(scoped.id);
        });

        it('should look a uuid key up by id alone', async () => {
            const { scoped } = await seedPair();

            const { entity } = await service.save(scoped.id, { description: 'changed' }, createAllowAllActor());

            expect(entity.id).toBe(scoped.id);
        });

        it('should refuse a realm key that does not resolve', async () => {
            await seedPair();

            await expect(
                service.save('name-scoped', { description: 'changed', realmId: 'unknown-realm' }, createAllowAllActor(), { updateOnly: true }),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });
    });
    describe('save by name with an owning client', () => {
        it('should not address a client owned row when no client is given', async () => {
            const owned = repository.seed(createFakeRole({
                name: 'name-owned',
                realmId: null,
                clientId: randomUUID(),
            }));

            const { entity, created } = await service.save('name-owned', { name: 'name-owned', description: 'changed' }, createMasterRealmActor());

            expect(created).toBe(true);
            expect(entity.id).not.toEqual(owned.id);
            expect(entity.clientId ?? null).toBeNull();
            expect(owned.description).not.toEqual('changed');
        });

        it('should address the client owned row when its client is given', async () => {
            const clientId = randomUUID();
            const clientRealmId = randomUUID();

            repository.onValidateRelations((input) => {
                if (input.clientId === clientId) {
                    input.client = { id: clientId, realmId: clientRealmId } as Role['client'];
                }
            });

            const global = repository.seed(createFakeRole({ name: 'name-owned', realmId: null }));
            const owned = repository.seed(createFakeRole({
                name: 'name-owned',
                realmId: clientRealmId,
                clientId,
            }));

            const { entity, created } = await service.save(
                'name-owned',
                { description: 'changed', clientId },
                createMasterRealmActor(),
            );

            expect(created).toBe(false);
            expect(entity.id).toEqual(owned.id);
            expect(global.description).not.toEqual('changed');
        });

        it('should not look the client up for a caller who may not write', async () => {
            let lookups = 0;

            repository.onValidateRelations(() => {
                lookups++;
            });

            await expect(service.save('name-owned', { clientId: randomUUID() }, createDenyAllActor())).rejects.toThrow();
            expect(lookups).toBe(0);
        });
    });
    describe('owning client (clientMatch)', () => {
        const realmId = randomUUID();
        const otherRealmId = randomUUID();
        const clientId = randomUUID();
        const otherClientId = randomUUID();
        const otherRealmClientId = randomUUID();

        const names = [
            PermissionName.ROLE_CREATE,
            PermissionName.ROLE_READ,
            PermissionName.ROLE_UPDATE,
            PermissionName.ROLE_DELETE,
        ];

        const clientRealms: Record<string, string> = {
            [clientId]: realmId,
            [otherClientId]: realmId,
            [otherRealmClientId]: otherRealmId,
        };

        let owned: Role;
        let foreign: Role;
        let global: Role;
        let otherRealm: Role;

        beforeEach(() => {
            repository.onValidateRelations((input) => {
                if (typeof input.clientId === 'string' && clientRealms[input.clientId]) {
                    input.client = { id: input.clientId, realmId: clientRealms[input.clientId] } as Role['client'];
                }
            });

            vi.spyOn(repository, 'findMany').mockImplementation(async (input) => {
                const query = defineEntityQuery(input);
                const { data } = applyQuery(query, repository.getAll());

                return {
                    data,
                    meta: {
                        total: data.length,
                        offset: 0,
                        limit: 50,
                    },
                };
            });

            [owned, foreign, global, otherRealm] = repository.seed([
                createFakeRole({ realmId, clientId }),
                createFakeRole({ realmId, clientId: otherClientId }),
                createFakeRole({ realmId: null, clientId: null }),
                createFakeRole({ realmId: otherRealmId, clientId: otherRealmClientId }),
            ]);
        });

        const createActor = (unrestricted?: boolean) => createClientMatchActor({
            clientId,
            realmId,
            names,
            unrestricted,
        });

        it('should create a role the actor owns', async () => {
            const entity = await service.create({ name: 'owned-create', clientId }, await createActor());

            expect(entity.clientId).toEqual(clientId);
            expect(entity.realmId).toEqual(realmId);
        });

        it('should refuse a role another client owns', async () => {
            await expect(service.create({ name: 'foreign-create', clientId: otherClientId }, await createActor()))
                .rejects.toThrow(PermissionError);
        });

        it('should refuse a role no client owns', async () => {
            await expect(service.create({ name: 'unowned-create', realmId }, await createActor()))
                .rejects.toThrow(PermissionError);
        });

        it('should update an owned role', async () => {
            const entity = await service.update(owned.id, { description: 'changed by owner' }, await createActor());

            expect(entity.description).toEqual('changed by owner');
        });

        it('should refuse to update a foreign or global role', async () => {
            const actor = await createActor();

            await expect(service.update(foreign.id, { description: 'changed by stranger' }, actor))
                .rejects.toThrow(PermissionError);
            await expect(service.update(global.id, { description: 'changed by stranger' }, actor))
                .rejects.toThrow(PermissionError);
        });

        it('should not move the ownership on update', async () => {
            const entity = await service.update(owned.id, { clientId: otherClientId }, await createActor());

            expect(entity.clientId).toEqual(clientId);

            expect((await repository.findOneById(owned.id))!.clientId).toEqual(clientId);
        });

        it('should delete an owned role', async () => {
            await service.delete(owned.id, await createActor());

            expect(await repository.findOneById(owned.id)).toBeNull();
        });

        it('should refuse to delete a foreign or global role', async () => {
            const actor = await createActor();

            await expect(service.delete(foreign.id, actor)).rejects.toThrow(PermissionError);
            await expect(service.delete(global.id, actor)).rejects.toThrow(PermissionError);
        });

        it('should list only owned roles', async () => {
            const actor = await createActor();
            const scope = await service.scopeRead(await decodeQuery({}, { schema: roleSchema, actor }), actor);

            expect(scope.post).toBe(false);

            const result = await service.getMany({}, actor);

            expect(result.data.map((row) => row.id)).toEqual([owned.id]);
        });

        it('should list only owned roles under a projection', async () => {
            const result = await service.getMany({ fields: 'name' }, await createActor());

            expect(result.data.map((row) => row.name)).toEqual([owned.name]);
        });

        it('should list only owned roles under a projection checked per row', async () => {
            const actor = await createClientMatchActor({
                clientId,
                realmId,
                names,
                policy: {
                    type: BuiltInPolicyType.COMPOSITE,
                    // a consensus is never lowered to a row condition
                    decisionStrategy: DecisionStrategy.CONSENSUS,
                    children: [{ type: BuiltInPolicyType.CLIENT_MATCH }],
                },
            });
            const scope = await service.scopeRead(await decodeQuery({ fields: 'name' }, { schema: roleSchema, actor }), actor);

            expect(scope.post).toBe(true);

            const result = await service.getMany({ fields: 'name' }, actor);

            expect(result.data.map((row) => row.name)).toEqual([owned.name]);
            expect(result.data[0]).toHaveProperty('clientId', clientId);
        });

        it('should list every reached role for an unrestricted grant', async () => {
            const result = await service.getMany({}, await createActor(true));

            expect(result.data.map((row) => row.id).sort()).toEqual([owned.id, foreign.id].sort());
            expect(result.data.map((row) => row.id)).not.toContain(otherRealm.id);
        });

        it('should read an owned role only', async () => {
            const actor = await createActor();

            expect((await service.getOne(owned.id, actor)).id).toEqual(owned.id);
            await expect(service.getOne(foreign.id, actor)).rejects.toThrow(PermissionError);
        });

        it('should carry the owner on every record check', async () => {
            const actor = createAllowAllActor();

            await service.getMany({}, actor);
            await service.getOne(foreign.id, actor);
            await service.create({ name: 'owner-carried', clientId }, actor);
            await service.update(foreign.id, { description: 'changed by admin' }, actor);
            await service.delete(foreign.id, actor);

            const owners = [
                ...actor.permissionEvaluator.evaluateOneOfCalls,
                ...actor.permissionEvaluator.evaluateCalls,
            ].map((call) => call.data!.get(BuiltInPolicyType.CLIENT_MATCH));

            expect(owners).not.toContain(undefined);
            expect(owners).toContain(clientId);
            expect(owners).toContain(null);
            expect(actor.permissionEvaluator.compileCalls[0]!.clientAttributeName).toEqual('clientId');
        });
    });

    // validateRelations proves only that the referenced row exists, so the
    // realm of the folder is checked here.
    describe('path (folder)', () => {
        const clientId = randomUUID();
        const realmId = randomUUID();

        beforeEach(() => {
            repository.onValidateRelations((input) => {
                if (input.clientId === clientId) {
                    input.client = { id: clientId, realmId } as Role['client'];
                }
            });
        });

        const seedFolder = (folderRealmId: string | null) => pathRepository.seed(createFakePath({
            realmId: folderRealmId,
            path: 'forum',
        })).id;

        it.each([
            ['a folder of its own realm', realmId, realmId],
            ['a folder whose realm id is spelled in another case', realmId, realmId.toUpperCase()],
            ['a global folder', realmId, null],
            ['a global folder when the row is global', null, null],
        ])('should file the row under %s', async (_name, rowRealmId, folderRealmId) => {
            const pathId = seedFolder(folderRealmId);

            const created = await service.create({
                ...createFakeRole(),
                realmId: rowRealmId,
                pathId,
            }, createAllowAllActor());

            expect(created.pathId).toBe(pathId);

            const entity = repository.seed(createFakeRole({ realmId: rowRealmId }));
            const updated = await service.update(entity.id, { pathId }, createAllowAllActor());

            expect(updated.pathId).toBe(pathId);
            expect((await service.update(entity.id, { pathId: null }, createAllowAllActor())).pathId).toBeNull();
        });

        it.each([
            ['a folder of another realm', realmId, randomUUID()],
            ['a folder of a realm when the row is global', null, realmId],
        ])('should refuse %s', async (_name, rowRealmId, folderRealmId) => {
            const pathId = seedFolder(folderRealmId);

            await expect(service.create({
                ...createFakeRole(),
                realmId: rowRealmId,
                pathId,
            }, createAllowAllActor())).rejects.toThrow('The path belongs to another realm.');

            const entity = repository.seed(createFakeRole({ realmId: rowRealmId }));

            await expect(service.update(entity.id, { pathId }, createAllowAllActor()))
                .rejects.toThrow('The path belongs to another realm.');
            expect((await repository.findOneById(entity.id))!.pathId).toBeUndefined();
        });

        it('should check a client-owned row without a realm against the realm of its client', async () => {
            const pathId = seedFolder(realmId);
            const created = await service.create({
                ...createFakeRole(),
                clientId,
                pathId,
            }, createAllowAllActor());

            expect(created.realmId).toBe(realmId);
            expect(created.pathId).toBe(pathId);

            await expect(service.create({
                ...createFakeRole(),
                clientId,
                pathId: seedFolder(randomUUID()),
            }, createAllowAllActor())).rejects.toThrow('The path belongs to another realm.');
        });

        it('should answer the permission gate before the folder', async () => {
            const pathId = seedFolder(randomUUID());
            const rowRealmId = realmId;
            const entity = repository.seed(createFakeRole({ realmId: rowRealmId }));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.deny('evaluate');

            await expect(service.create({
                ...createFakeRole(),
                realmId,
                pathId,
            }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(service.update(entity.id, { pathId }, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });
});
