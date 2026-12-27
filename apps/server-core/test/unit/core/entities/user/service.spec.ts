/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { AttributeKind, defineEntityQuery } from 'repoly';
import {
    EntityType,
    IdentityType,
    PermissionName,
    UserAttributeName,
} from '@authup/core-kit';
import type { Realm, User } from '@authup/core-kit';
import {
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PermissionError,
    PermissionEvaluator,
    PermissionMemoryProvider,
    PolicyDefaultEvaluators,
    PolicyEngine,
    RealmScope,
} from '@authup/access';
import type { ActorContext } from '@authup/server-kit';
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
import { userSchema } from '../../../../../src/core/entities/user/schema.ts';
import { UserService } from '../../../../../src/core/entities/user/service.ts';
import { readDefaultFieldNames } from '../../../../../src/core/query/index.ts';
import {
    FakePermissionEvaluator,
    createAllowAllActor,
    createDenyAllActor,
    createNonMasterRealmActor,
} from '@authup/server-test-kit';
import type { FakeActorContext } from '@authup/server-test-kit';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { FakeSessionManager, readEvaluatedRecordRealms, toNarrowable } from '../../helpers/index.ts';
import { FakePathRepository } from '../path/fake-repository.ts';
import { FakeUserRepository } from './fake-repository.ts';
import { USER_ATTRIBUTE_STORE } from '../../../../../src/app/modules/database/repositories/attribute/store.ts';
import { createAttributeRow, replayWithAttributeRows } from '../../helpers/attribute-rows.ts';
import { createFakePath, createFakeUser } from '../../../../utils/domains/index.ts';

function createSelfActor(userId: string, userName?: string, realmId?: string): FakeActorContext {
    const rId = realmId || randomUUID();

    return {
        permissionEvaluator: new FakePermissionEvaluator(),
        identity: {
            type: IdentityType.USER,
            data: {
                id: userId,
                name: userName || 'self-user',
                realmId: rId,
                realm: {
                    id: rId,
                    name: 'test-realm',
                } as Realm,
            } as User,
        },
    };
}

describe('core/entities/user/service', () => {
    let repository: FakeUserRepository;
    let realmRepository: FakeRealmRepository;
    let service: UserService;

    beforeEach(() => {
        repository = new FakeUserRepository();
        realmRepository = new FakeRealmRepository();
        service = new UserService({
            repository,
            realmRepository,
        });
    });

    describe('getMany', () => {
        it('should return entities when actor has permission', async () => {
            repository.seed([createFakeUser()]);

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(1);
        });

        it('should call preCheckOneOf with read/update/delete permissions', async () => {
            const actor = createAllowAllActor();

            await service.getMany({}, actor);
            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toContainEqual({
                name: [
                    PermissionName.USER_READ,
                    PermissionName.USER_UPDATE,
                    PermissionName.USER_DELETE,
                ],
            });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(service.getMany({}, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should always include self in results without per-record check', async () => {
            const [selfUser] = repository.seed([
                createFakeUser({ name: 'self' }),
                createFakeUser({ name: 'other' }),
            ]);

            const actor = createSelfActor(selfUser.id);

            actor.permissionEvaluator.deny('evaluateOneOf');

            const result = await service.getMany({}, actor);

            expect(result.data).toHaveLength(1);
            expect(result.data[0].id).toBe(selfUser.id);
        });

        it('should evaluate the whole row of a projected read and answer the projection', async () => {
            const [selfUser, other] = repository.seed([
                createFakeUser({ name: 'self', realmId: randomUUID() }),
                createFakeUser({ name: 'other', realmId: randomUUID() }),
            ]);

            const actor = createSelfActor(selfUser.id);
            const evaluated: Record<string, any>[] = [];

            actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                if (method === 'evaluateOneOf') {
                    evaluated.push({ ...ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES) });
                }
            });

            const spy = vi.spyOn(repository, 'findMany');

            const result = await service.getMany({ fields: 'displayName' }, actor);

            const loaded = defineEntityQuery(spy.mock.calls[0]![0]).fields.value.map((field) => field.name);

            // the default row plus the column declared for the check
            expect([...loaded].sort()).toEqual([...readDefaultFieldNames(userSchema)!, 'email'].sort());

            // the own row is kept without an evaluation
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(1);

            const data = actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!;

            expect(evaluated).toHaveLength(1);
            expect(evaluated[0]).toHaveProperty('id', other.id);
            expect(evaluated[0]).toHaveProperty('name', 'other');

            // the fake repository answers a row with every seeded property;
            // of the columns a read loads, only the requested ones are named
            const defaults = readDefaultFieldNames(userSchema)!;
            const names = data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES);

            expect(names.filter((name) => defaults.includes(name)).sort())
                .toEqual(['displayName', 'id', 'realmId']);

            expect(result.data).toHaveLength(2);

            for (const row of result.data) {
                expect(Object.keys(row).filter((name) => defaults.includes(name)).sort())
                    .toEqual(['displayName', 'id', 'realmId']);
            }
        });

        it('should filter out other users on per-record permission failure', async () => {
            repository.seed([createFakeUser({ name: 'other' })]);

            const actor = createSelfActor(randomUUID());

            actor.permissionEvaluator.deny('evaluateOneOf');

            const result = await service.getMany({}, actor);

            expect(result.data).toHaveLength(0);
            expect(result.meta.total).toBe(1);
        });

        it('should serve an email filter when the reach is decided per row', async () => {
            const [user] = repository.seed([
                createFakeUser({ name: 'other', email: 'other@example.com' }),
                createFakeUser({ name: 'another', email: 'another@example.com' }),
            ]);

            const result = await service.getMany(
                { filter: { email: user.email } },
                createSelfActor(randomUUID()),
            );

            expect(result.data.map((row) => row.id)).toEqual([user.id]);
        });

        it('should apply an email filter within a compiled reach', async () => {
            const realmId = randomUUID();
            const [user] = repository.seed([
                createFakeUser({
                    name: 'reached',
                    email: 'reached@example.com',
                    realmId,
                }),
                createFakeUser({
                    name: 'sibling',
                    email: 'sibling@example.com',
                    realmId,
                }),
                createFakeUser({
                    name: 'foreign',
                    email: 'foreign@example.com',
                    realmId: randomUUID(),
                }),
            ]);

            const actor = createSelfActor(randomUUID());

            actor.permissionEvaluator.setCompileResult({ verdict: 'conditional', condition: eq('realmId', realmId) });

            const reached = await service.getMany({ filter: { email: user.email } }, actor);
            const foreign = await service.getMany({ filter: { email: 'foreign@example.com' } }, actor);

            expect(reached.data.map((row) => row.id)).toEqual([user.id]);
            expect(foreign.data).toEqual([]);
            expect(foreign.meta.total).toBe(0);
        });

        it('should propagate a non-permission failure of the per-record check', async () => {
            repository.seed([createFakeUser({ name: 'other' })]);

            const actor = createSelfActor(randomUUID());

            actor.permissionEvaluator.setBehavior(({ method }) => {
                if (method === 'evaluateOneOf') {
                    throw new Error('provider unavailable');
                }
            });

            await expect(service.getMany({}, actor)).rejects.toThrow('provider unavailable');
        });

        it('composes the self short-circuit with a compiled conditional as WHERE and skips per-row evaluation', async () => {
            const realmId = randomUUID();
            // the self row lives OUTSIDE the compiled realm condition — only the
            // ownership OR-term can include it
            const [selfUser, foreignSameRealm, foreignOtherRealm] = repository.seed([
                createFakeUser({ name: 'self', realmId: randomUUID() }),
                createFakeUser({ name: 'same-realm', realmId }),
                createFakeUser({ name: 'other-realm', realmId: randomUUID() }),
            ]);

            const actor = createSelfActor(selfUser.id);

            actor.permissionEvaluator.setCompileResult({
                verdict: 'conditional',
                condition: eq('realmId', realmId),
            });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            // replay the query the
            // service built over the seeded rows instead
            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, [selfUser, foreignSameRealm, foreignOtherRealm]);

            expect(applied.data.map((row) => row.id).sort())
                .toEqual([selfUser.id, foreignSameRealm.id].sort());

            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });

        it('restricts to the own row on a compiled deny', async () => {
            const [selfUser, foreign] = repository.seed([
                createFakeUser({ name: 'self' }),
                createFakeUser({ name: 'other' }),
            ]);

            const actor = createSelfActor(selfUser.id);

            actor.permissionEvaluator.setCompileResult({ verdict: 'deny' });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, [selfUser, foreign]);

            expect(applied.data.map((row) => row.id)).toEqual([selfUser.id]);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
        });
    });

    describe('getMany replayed over attribute rows', () => {
        let alice: User;
        let bob: User;
        let carol: User;
        let rows: ReturnType<typeof createAttributeRow>[];

        beforeEach(() => {
            [alice, bob, carol] = repository.seed([
                createFakeUser({ name: 'alice' }),
                createFakeUser({ name: 'bob' }),
                createFakeUser({ name: 'carol' }),
            ]);

            rows = [
                createAttributeRow(USER_ATTRIBUTE_STORE, alice.id, 'department', 'Engineering'),
                createAttributeRow(USER_ATTRIBUTE_STORE, alice.id, 'app.theme', 'dark'),
                createAttributeRow(USER_ATTRIBUTE_STORE, alice.id, 'level', 3),
                createAttributeRow(USER_ATTRIBUTE_STORE, alice.id, UserAttributeName.LOCALE, 'de', AttributeKind.INTERNAL),
                createAttributeRow(USER_ATTRIBUTE_STORE, alice.id, UserAttributeName.COLOR_MODE, 'dark', AttributeKind.INTERNAL),
                // an internal row is no custom attribute, a custom row no property
                createAttributeRow(USER_ATTRIBUTE_STORE, bob.id, 'department', 'engineering', AttributeKind.INTERNAL),
                createAttributeRow(USER_ATTRIBUTE_STORE, bob.id, UserAttributeName.LOCALE, 'de'),
                createAttributeRow(USER_ATTRIBUTE_STORE, bob.id, 'level', '3'),
                createAttributeRow(USER_ATTRIBUTE_STORE, carol.id, 'app', { theme: 'dark' }),
            ];
        });

        async function replay(input: Record<string, any>) {
            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany(input, createAllowAllActor());

            return replayWithAttributeRows(defineEntityQuery(spy.mock.lastCall![0]), repository.getAll(), {
                schema: EntityType.USER,
                store: USER_ATTRIBUTE_STORE,
                rows,
            });
        }

        function names(output: { data: User[] }) {
            return output.data.map((row) => row.name).sort();
        }

        it('should match a custom attribute through its hash, case-insensitively', async () => {
            expect(names(await replay({ filter: { 'attributes.department': 'engineering' } }))).toEqual(['alice']);
        });

        it('should match a literal dotted key and never a nested JSON value', async () => {
            expect(names(await replay({ filter: { 'attributes.app.theme': 'dark' } }))).toEqual(['alice']);
        });

        it('should match a number against number and string rows of the same text', async () => {
            expect(names(await replay({ filter: { 'attributes.level': 3 } }))).toEqual(['alice', 'bob']);
        });

        it.each([
            ['locale', 'de'],
            ['colorMode', 'dark'],
        ])('should match the %s property on internal rows only', async (field, value) => {
            expect(names(await replay({ filter: { [field]: value } }))).toEqual(['alice']);
        });

        it('should answer a missing key with no match', async () => {
            expect(names(await replay({ filter: { 'attributes.unknown': 'x' } }))).toEqual([]);
        });

        it('should mount requested keys decoded, a missing property as null and a missing attribute as absent', async () => {
            const output = await replay({ fields: ['+attributes.level', '+attributes.app.theme', '+attributes.app'] });
            const byName = Object.fromEntries(output.data.map((row) => [row.name, row]));

            expect(byName.alice!.attributes).toEqual({ level: 3, 'app.theme': 'dark' });
            expect(byName.alice!.locale).toEqual('de');
            expect(byName.bob!.attributes).toEqual({ level: '3' });
            expect(byName.bob!.locale).toBeNull();
            expect(byName.carol!.attributes).toEqual({ app: { theme: 'dark' } });
        });
    });

    describe('getOne', () => {
        it('should return entity by id', async () => {
            const entity = repository.seed(createFakeUser({ name: 'test-user' }));
            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.name).toBe('test-user');
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.getOne('non-existent-id', createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should allow self-access by id without permission check', async () => {
            const entity = repository.seed(createFakeUser({ name: 'self-user' }));

            const actor = createSelfActor(entity.id);

            actor.permissionEvaluator.deny('preEvaluateOneOf');

            const result = await service.getOne(entity.id, actor);

            expect(result.id).toBe(entity.id);
            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toHaveLength(0);
        });

        it('should allow self-access by name without permission check', async () => {
            const userName = 'self-user';
            const entity = repository.seed(createFakeUser({ name: userName }));

            const actor = createSelfActor(entity.id, userName);

            actor.permissionEvaluator.deny('preEvaluateOneOf');

            const result = await service.getOne(userName, actor);

            expect(result.id).toBe(entity.id);
        });

        describe('field projection', () => {
            // a read grant that withholds one column
            const buildActor = (): ActorContext => ({
                permissionEvaluator: toNarrowable(new PermissionEvaluator({
                    provider: new PermissionMemoryProvider([{
                        permission: { name: PermissionName.USER_READ },
                        realmScope: RealmScope.ANY,
                        policies: [
                            {
                                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                                invert: true,
                                names: ['lastName'],
                            },
                        ],
                    }]),
                    policyEngine: new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] }),
                })),
            });

            const seedUser = () => repository.seed(createFakeUser({ realmId: randomUUID() }));

            it('should judge the fields a read answers, not the columns it loads', async () => {
                const entity = seedUser();
                const result = await service.getOne(entity.id, buildActor(), { fields: 'id,name' });

                expect(result.id).toEqual(entity.id);
                expect(result).not.toHaveProperty('lastName');
            });

            it('should leave a withheld field out of a read that asks for it', async () => {
                const entity = seedUser();
                const result = await service.getOne(entity.id, buildActor(), { fields: 'id,lastName' });

                expect(result.id).toEqual(entity.id);
                expect(result).not.toHaveProperty('lastName');
            });

            it('should leave a withheld field out of an unprojected read', async () => {
                const entity = seedUser();
                const result = await service.getOne(entity.id, buildActor());

                expect(result.name).toEqual(entity.name);
                expect(result).not.toHaveProperty('lastName');
            });

            it('should evaluate the whole row and answer the projection', async () => {
                const entity = seedUser();
                const { lastName, email } = entity;
                const actor = createAllowAllActor();
                const evaluated: Record<string, any>[] = [];

                actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
                    if (method === 'evaluateOneOf') {
                        evaluated.push({ ...ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES) });
                    }
                });

                const spy = vi.spyOn(repository, 'findOne');

                const result = await service.getOne(entity.id, actor, { fields: 'displayName' });

                const loaded = spy.mock.calls[0]![1]!.fields.value.map((field) => field.name);

                // the default row plus the column declared for the check
                expect([...loaded].sort()).toEqual([...readDefaultFieldNames(userSchema)!, 'email'].sort());
                expect(evaluated[0]).toHaveProperty('email', email);
                expect(result).not.toHaveProperty('email');

                const data = actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!;

                expect(data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES)).not.toContain('email');

                const defaults = readDefaultFieldNames(userSchema)!;

                expect(evaluated).toHaveLength(1);
                expect(evaluated[0]).toHaveProperty('lastName', lastName);
                expect(data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES).filter((name) => defaults.includes(name)).sort())
                    .toEqual(['displayName', 'id', 'realmId']);
                expect(Object.keys(result).filter((name) => defaults.includes(name)).sort())
                    .toEqual(['displayName', 'id', 'realmId']);
            });

            it('should answer the projection of the own row', async () => {
                const entity = seedUser();
                const actor = createSelfActor(entity.id);

                const result = await service.getOne(entity.id, actor, { fields: 'displayName' });
                const defaults = readDefaultFieldNames(userSchema)!;

                expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(0);
                expect(Object.keys(result).filter((name) => defaults.includes(name)).sort())
                    .toEqual(['displayName', 'id', 'realmId']);
            });
        });

        it('should require permission for non-self access', async () => {
            const entity = repository.seed(createFakeUser({ name: 'other-user' }));

            await expect(
                service.getOne(entity.id, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should require permission when self-by-name resolves to a different user', async () => {
            const otherEntity = repository.seed(createFakeUser({ name: 'shared-name' }));
            const actor = createSelfActor(randomUUID(), 'shared-name');

            actor.permissionEvaluator.deny('preEvaluateOneOf');

            await expect(service.getOne('shared-name', actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            expect(otherEntity.name).toBe('shared-name');
        });
    });

    describe('create', () => {
        it('should create a user with valid data', async () => {
            const result = await service.create(
                {
                    name: 'new-user',
                    email: 'new@example.com',
                    password: 'securepass123',
                },
                createAllowAllActor(),
            );

            expect(result.id).toBeDefined();
            expect(result.name).toBe('new-user');
        });

        it('should hash password on create', async () => {
            const result = await service.create(
                {
                    name: 'hashed-user',
                    email: 'hashed@example.com',
                    password: 'plaintext123',
                },
                createAllowAllActor(),
            );

            expect(result.password).not.toBe('plaintext123');
            expect(result.password).toMatch(/^\$2[aby]\$/);
        });

        it('should call preCheck with USER_CREATE', async () => {
            const actor = createAllowAllActor();

            await service.create({
                name: 'test-user',
                email: 'test@example.com',
            }, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.USER_CREATE });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({
                    name: 'test-user',
                    email: 'test@example.com',
                }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should set realmId from actor for non-master realm', async () => {
            const realmId = randomUUID();
            const actor = createNonMasterRealmActor(realmId);

            const result = await service.create({
                name: 'realm-user',
                email: 'realm@example.com',
            }, actor);

            expect(result.realmId).toBe(realmId);
        });

        it('should reject a password below the default minimum length', async () => {
            await expect(
                service.create({
                    name: 'short-pass-user',
                    email: 'short-pass@example.com',
                    password: 'a'.repeat(9),
                }, createAllowAllActor()),
            ).rejects.toThrow(/password/i);
        });

        it('should accept a password at the default minimum length', async () => {
            const result = await service.create({
                name: 'floor-pass-user',
                email: 'floor-pass@example.com',
                password: 'a'.repeat(10),
            }, createAllowAllActor());

            expect(result.id).toBeDefined();
        });

        it('should honor a configured minimum password length', async () => {
            const strictService = new UserService({
                repository,
                realmRepository,
                passwordMinLength: 12,
            });

            await expect(
                strictService.create({
                    name: 'strict-pass-user',
                    email: 'strict-pass@example.com',
                    password: 'a'.repeat(11),
                }, createAllowAllActor()),
            ).rejects.toThrow(/password/i);

            const result = await strictService.create({
                name: 'strict-pass-user',
                email: 'strict-pass@example.com',
                password: 'a'.repeat(12),
            }, createAllowAllActor());

            expect(result.id).toBeDefined();
        });
    });

    describe('update', () => {
        it('should update an existing user', async () => {
            const entity = repository.seed(createFakeUser({ name: 'old-name' }));

            const result = await service.update(entity.id, { displayName: 'New Display' }, createAllowAllActor());

            expect(result.displayName).toBe('New Display');
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update('non-existent-id', { displayName: 'x' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should open one repository transaction for the write and none on create (#3526)', async () => {
            const entity = await service.create(createFakeUser({ realmId: randomUUID() }), createAllowAllActor());

            expect(repository.transactionCalls).toBe(0);

            await service.update(entity.id, { displayName: 'New Display' }, createAllowAllActor());
            expect(repository.transactionCalls).toBe(1);
        });

        // #3519. `email` is NOT on the self-manage denylist, so a user may
        // change their own address. Without this the claim would keep asserting
        // a verification that belonged to the PREVIOUS address, which is the
        // email-based account-linking takeover the claim is read for.
        describe('emailVerified', () => {
            it('should clear it when the address changes', async () => {
                const entity = repository.seed(createFakeUser({
                    email: 'old@example.com',
                    emailVerified: true,
                }));

                const result = await service.update(
                    entity.id,
                    { email: 'new@example.com' },
                    createAllowAllActor(),
                );

                expect(result.email).toBe('new@example.com');
                expect(result.emailVerified).toBe(false);
            });

            // Resubmitting the SAME address is not a change, so the clear must
            // not fire — the guard compares values, never mere presence of the
            // `email` key.
            it('should keep it when the same address is resubmitted', async () => {
                const entity = repository.seed(createFakeUser({
                    email: 'same@example.com',
                    emailVerified: true,
                }));

                const result = await service.update(
                    entity.id,
                    {
                        email: 'same@example.com',
                        displayName: 'New Display',
                    },
                    createAllowAllActor(),
                );

                expect(result.displayName).toBe('New Display');
                expect(result.emailVerified).toBe(true);
            });

            it('should keep it when the payload does not carry an address', async () => {
                const entity = repository.seed(createFakeUser({
                    email: 'kept@example.com',
                    emailVerified: true,
                }));

                const result = await service.update(
                    entity.id,
                    { displayName: 'New Display' },
                    createAllowAllActor(),
                );

                expect(result.emailVerified).toBe(true);
            });

            // So an admin can change the address and vouch for the new one in a
            // single request, rather than needing a second call to undo the
            // clear. The submitted value DIFFERS from the stored one, which is
            // what makes it an assertion rather than an echo.
            it('should let an explicit value in the same payload win', async () => {
                const entity = repository.seed(createFakeUser({
                    email: 'old@example.com',
                    emailVerified: false,
                }));

                const result = await service.update(
                    entity.id,
                    {
                        email: 'new@example.com',
                        emailVerified: true,
                    },
                    createAllowAllActor(),
                );

                expect(result.email).toBe('new@example.com');
                expect(result.emailVerified).toBe(true);
            });

            // `AUserForm` posts its whole reactive state on every save, hydrated
            // from the record it loaded, so an address change from the console
            // always carries the stored `emailVerified` back with it. Reading
            // that as a deliberate vouch made the rule above unreachable from
            // the one UI that ships with the feature.
            it('should clear it when a changed address carries a merely echoed value', async () => {
                const entity = repository.seed(createFakeUser({
                    email: 'old@example.com',
                    emailVerified: true,
                }));

                const result = await service.update(
                    entity.id,
                    {
                        email: 'new@example.com',
                        emailVerified: true,
                    },
                    createAllowAllActor(),
                );

                expect(result.email).toBe('new@example.com');
                expect(result.emailVerified).toBe(false);
            });

            // The mirror of the above: an admin may still explicitly REVOKE
            // verification while leaving the address alone.
            it('should honour an explicit revoke with no address change', async () => {
                const entity = repository.seed(createFakeUser({
                    email: 'kept@example.com',
                    emailVerified: true,
                }));

                const result = await service.update(
                    entity.id,
                    { emailVerified: false },
                    createAllowAllActor(),
                );

                expect(result.emailVerified).toBe(false);
            });
        });

        it('should hash password on update', async () => {
            const entity = repository.seed(createFakeUser());

            const result = await service.update(entity.id, { password: 'new-pass-123' }, createAllowAllActor());

            expect(result.password).toMatch(/^\$2[aby]\$/);
        });

        // The realm is immutable after creation. The junction rows and every
        // per-user child table denormalize it, so a move would strand them.
        it('should ignore a submitted realmId that matches the own realm', async () => {
            const realm = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({ realmId: realm.id }));

            const result = await service.update(
                entity.id,
                {
                    displayName: 'New Display',
                    realmId: realm.id,
                },
                createAllowAllActor(),
            );

            expect(result.displayName).toBe('New Display');
            expect(result.realmId).toBe(realm.id);
        });

        it('should not move the user to another realm', async () => {
            const realm = realmRepository.getMasterRealm();
            const [target] = realmRepository.seed([{
                id: randomUUID(),
                name: 'target',
            }]);
            const entity = repository.seed(createFakeUser({ realmId: realm.id }));

            await expect(
                service.update(entity.id, { realmId: target.id }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });

            expect((await repository.findOneById(entity.id))!.realmId).toBe(realm.id);
        });
    });

    // validateRelations proves only that the referenced row exists, so the
    // realm of the folder is checked here.
    describe('path (folder)', () => {
        let pathRepository: FakePathRepository;

        beforeEach(() => {
            pathRepository = new FakePathRepository();
            service = new UserService({
                repository,
                realmRepository,
                pathRepository,
            });
        });

        it('should file the row under a folder of its own realm', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: realm.id,
                path: 'sales',
            }));

            const result = await service.create({
                ...createFakeUser(),
                realmId: realm.id,
                pathId: folder.id,
            }, createAllowAllActor());

            expect(result.pathId).toBe(folder.id);
        });

        it.each([
            ['a global folder', () => null],
            ['a folder whose realm id is spelled in another case', (realmId: string) => realmId.toUpperCase()],
        ])('should file the row under %s', async (_name, folderRealm) => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: folderRealm(realm.id),
                path: 'sales',
            }));

            const created = await service.create({
                ...createFakeUser(),
                realmId: realm.id,
                pathId: folder.id,
            }, createAllowAllActor());

            expect(created.pathId).toBe(folder.id);

            const entity = repository.seed(createFakeUser({ realmId: realm.id }));
            const updated = await service.update(entity.id, { pathId: folder.id }, createAllowAllActor());

            expect(updated.pathId).toBe(folder.id);
        });

        it('should answer the permission gate before the folder', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: randomUUID(),
                path: 'sales',
            }));
            const entity = repository.seed(createFakeUser({ realmId: realm.id }));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.deny('evaluate');

            await expect(service.create({
                ...createFakeUser(),
                realmId: realm.id,
                pathId: folder.id,
            }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(service.update(entity.id, { pathId: folder.id }, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should refuse a folder of another realm', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: randomUUID(),
                path: 'sales',
            }));

            await expect(
                service.create({
                    ...createFakeUser(),
                    realmId: realm.id,
                    pathId: folder.id,
                }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should refile on update', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: realm.id,
                path: 'sales/berlin',
            }));
            const entity = repository.seed(createFakeUser({ realmId: realm.id }));

            const result = await service.update(
                entity.id,
                { pathId: folder.id },
                createAllowAllActor(),
            );

            expect(result.pathId).toBe(folder.id);
            expect(repository.transactionCalls).toBe(1);
        });

        it('should refuse a folder of another realm on update', async () => {
            const realm = realmRepository.getMasterRealm();
            const folder = pathRepository.seed(createFakePath({
                realmId: randomUUID(),
                path: 'sales',
            }));
            const entity = repository.seed(createFakeUser({ realmId: realm.id }));

            await expect(
                service.update(entity.id, { pathId: folder.id }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            expect((await repository.findOneById(entity.id))!.pathId).toBeUndefined();
        });

        // #3654: a grant restricted to one folder must hold for the stored row
        // AND the updated one, or a refile moves a foreign row into reach.
        describe('USER_UPDATE grant with an attribute names policy', () => {
            const buildActor = (permission: `${PermissionName}`, policy: { names: string[], invert?: boolean }): ActorContext => ({
                permissionEvaluator: toNarrowable(new PermissionEvaluator({
                    provider: new PermissionMemoryProvider([{
                        permission: { name: permission },
                        realmScope: RealmScope.ANY,
                        policies: [{ type: BuiltInPolicyType.ATTRIBUTE_NAMES, ...policy }],
                    }]),
                    policyEngine: new PolicyEngine({ decisionPoints: [new LocalPolicyDecisionPoint(PolicyDefaultEvaluators)] }),
                })),
            });

            const seedUser = () => repository.seed(createFakeUser({ realmId: realmRepository.getMasterRealm().id }));

            it('should allow a change of another field than the withheld one', async () => {
                const { id, email } = seedUser();
                const actor = buildActor(PermissionName.USER_UPDATE, { names: ['email'], invert: true });

                await expect(service.update(id, { displayName: 'New' }, actor)).resolves.toMatchObject({ displayName: 'New' });
                await expect(service.update(id, { displayName: 'Newer', email }, actor)).resolves.toMatchObject({ displayName: 'Newer' });
                await expect(service.update(id, { email: 'other@example.com' }, actor)).rejects.toBeInstanceOf(PermissionError);
                await expect(service.update(id, { displayName: 'Newest', email: 'other@example.com' }, actor)).rejects.toBeInstanceOf(PermissionError);
            });

            it('should allow a change of the allowed field alone', async () => {
                const { id } = seedUser();
                const actor = buildActor(PermissionName.USER_UPDATE, { names: ['displayName', 'pathId'] });
                const { id: pathId } = pathRepository.seed(createFakePath({
                    realmId: realmRepository.getMasterRealm().id,
                    path: 'allowed',
                }));

                await expect(service.update(id, { displayName: 'New' }, actor)).resolves.toMatchObject({ displayName: 'New' });
                await expect(service.update(id, { pathId }, actor)).resolves.toMatchObject({ pathId });
                await expect(service.update(id, { firstName: 'New' }, actor)).rejects.toBeInstanceOf(PermissionError);
                await expect(service.update(id, { password: 'new-password-1' }, actor)).rejects.toBeInstanceOf(PermissionError);
            });

            it('should judge the verification an address change resets', async () => {
                const { id } = repository.seed(createFakeUser({
                    realmId: realmRepository.getMasterRealm().id,
                    emailVerified: true,
                }));
                const actor = buildActor(PermissionName.USER_UPDATE, { names: ['emailVerified'], invert: true });

                await expect(service.update(id, { email: 'other@example.com' }, actor)).rejects.toBeInstanceOf(PermissionError);
                await expect(service.update(id, { displayName: 'New' }, actor)).resolves.toMatchObject({ displayName: 'New' });
            });

            it('should delete a user whose address the policy withholds', async () => {
                const { id } = seedUser();

                await service.delete(id, buildActor(PermissionName.USER_DELETE, { names: ['email'], invert: true }));

                expect(await repository.findOneBy({ id })).toBeNull();
            });
        });

        describe('restricted USER_UPDATE grant', () => {
            let realmId: string;
            let reachable: string;
            let unreachable: string;
            let actor: FakeActorContext;

            beforeEach(() => {
                realmId = realmRepository.getMasterRealm().id;
                reachable = pathRepository.seed(createFakePath({ realmId, path: 'analyses' })).id;
                unreachable = pathRepository.seed(createFakePath({ realmId, path: 'other' })).id;

                actor = createAllowAllActor();
                actor.permissionEvaluator.setBehavior((call) => {
                    if (call.method !== 'evaluate' || call.ctx.name !== PermissionName.USER_UPDATE) {
                        return;
                    }

                    const attributes = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) as Partial<User>;

                    if (attributes.pathId !== reachable) {
                        throw PermissionError.denied('path');
                    }
                });
            });

            it('should evaluate the stored and the updated row in the user\'s realm', async () => {
                const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                await service.update(entity.id, { displayName: 'New Display' }, actor);
                expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.USER_UPDATE))
                    .toEqual([realmId, realmId]);
            });

            it('should refuse moving an unreachable row into reach', async () => {
                const entity = repository.seed(createFakeUser({ realmId, pathId: unreachable }));

                await expect(service.update(entity.id, { pathId: reachable }, actor))
                    .rejects.toBeInstanceOf(PermissionError);
            });

            it('should allow updating a row that stays in reach', async () => {
                const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                const result = await service.update(entity.id, { displayName: 'New Display' }, actor);

                expect(result.displayName).toBe('New Display');
            });

            it('should refuse moving a reachable row out of reach', async () => {
                const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                await expect(service.update(entity.id, { pathId: unreachable }, actor))
                    .rejects.toBeInstanceOf(PermissionError);
            });

            // The verdict above is taken on a row read before the write
            // transaction. A change committed in between must be authorized
            // again against the row the write lands on.
            describe('a change committed between the read and the write', () => {
                const commitConcurrently = (id: string, data: Partial<User>) => {
                    repository.beforeTransaction = async () => {
                        const row = await repository.findOneBy({ id });

                        await repository.save({ ...row!, ...data });
                    };
                };

                const countUpdateEvaluations = () => actor.permissionEvaluator.evaluateCalls
                    .filter((call) => call.name === PermissionName.USER_UPDATE).length;

                it('should evaluate once and open one transaction when nothing changed', async () => {
                    const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                    await service.update(entity.id, { displayName: 'New Display' }, actor);

                    expect(repository.transactionCalls).toBe(1);
                    expect(countUpdateEvaluations()).toBe(2);
                });

                it('should refuse the write when the fresh row is out of reach', async () => {
                    const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                    commitConcurrently(entity.id, { pathId: unreachable });

                    await expect(service.update(entity.id, { displayName: 'New Display' }, actor))
                        .rejects.toBeInstanceOf(PermissionError);

                    const stored = await repository.findOneById(entity.id);

                    expect(stored!.pathId).toBe(unreachable);
                    expect(stored!.displayName).not.toBe('New Display');
                });

                it('should re-authorize and keep a concurrent change that stays in reach', async () => {
                    const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                    commitConcurrently(entity.id, { firstName: 'concurrent' });

                    const result = await service.update(entity.id, { displayName: 'New Display' }, actor);

                    expect(result.firstName).toBe('concurrent');
                    expect(result.displayName).toBe('New Display');
                    expect(repository.transactionCalls).toBe(2);
                    expect(countUpdateEvaluations()).toBe(4);
                });

                it('should re-authorize against an address changed concurrently', async () => {
                    const entity = repository.seed(createFakeUser({
                        realmId,
                        pathId: reachable,
                        email: 'before@example.com',
                    }));

                    // like the database, a plain read does not carry the address
                    const read = repository.findOneBy.bind(repository);

                    vi.spyOn(repository, 'findOneByWithEmail').mockImplementation((where) => read(where));
                    vi.spyOn(repository, 'findOneBy').mockImplementation(async (where) => {
                        const row = await read(where);

                        if (!row) {
                            return null;
                        }

                        const bare: Partial<User> = { ...row };

                        delete bare.email;

                        return bare as User;
                    });

                    let committed = false;

                    repository.beforeTransaction = async () => {
                        if (committed) {
                            return;
                        }

                        committed = true;

                        const row = await read({ id: entity.id });

                        await repository.save({ ...row!, email: 'after@example.com' });
                    };

                    await service.update(entity.id, { displayName: 'New Display' }, actor);

                    expect(repository.transactionCalls).toBe(2);
                    expect(countUpdateEvaluations()).toBe(4);
                });

                it('should still drop a field echoed from the first read on the retry', async () => {
                    const entity = repository.seed(createFakeUser({
                        realmId,
                        pathId: reachable,
                        active: true,
                    }));

                    commitConcurrently(entity.id, { active: false });

                    const result = await service.update(entity.id, { displayName: 'New Display', active: true }, actor);

                    expect(repository.transactionCalls).toBe(2);
                    expect(result.active).toBe(false);
                    expect(result.displayName).toBe('New Display');
                });

                it('should answer a conflict when the row never stabilizes', async () => {
                    const entity = repository.seed(createFakeUser({ realmId, pathId: reachable }));

                    let counter = 0;

                    repository.beforeTransaction = async () => {
                        const row = await repository.findOneBy({ id: entity.id });

                        counter += 1;
                        await repository.save({ ...row!, firstName: `concurrent-${counter}` });
                    };

                    await expect(service.update(entity.id, { displayName: 'New Display' }, actor))
                        .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });
                    expect(repository.transactionCalls).toBe(3);
                    expect((await repository.findOneById(entity.id))!.displayName).not.toBe('New Display');
                });
            });
        });
    });

    describe('self-edit fallback', () => {
        const denyOnlyUserUpdate = (actor: FakeActorContext) => {
            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'preEvaluate' && call.ctx.name === PermissionName.USER_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });
        };

        it('should allow self-edit without USER_UPDATE permission', async () => {
            const entity = repository.seed(createFakeUser({ name: 'self-user' }));

            const actor = createSelfActor(entity.id);

            denyOnlyUserUpdate(actor);

            const result = await service.update(entity.id, { displayName: 'Updated' }, actor);

            expect(result.displayName).toBe('Updated');

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.USER_SELF_MANAGE });
            expect(actor.permissionEvaluator.evaluateCalls).toContainEqual(
                expect.objectContaining({ name: PermissionName.USER_SELF_MANAGE }),
            );
        });

        it('should evaluate USER_SELF_MANAGE against the validated input data only', async () => {
            const entity = repository.seed(createFakeUser({ name: 'self-user' }));

            const actor = createSelfActor(entity.id);

            denyOnlyUserUpdate(actor);

            await service.update(entity.id, { displayName: 'Updated' }, actor);

            const selfManageCall = actor.permissionEvaluator.evaluateCalls.find(
                (c) => c.name === PermissionName.USER_SELF_MANAGE,
            );

            expect(selfManageCall).toBeDefined();

            const attrs = selfManageCall!.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

            expect(attrs).toHaveProperty('displayName', 'Updated');
            expect(attrs).not.toHaveProperty('id');
            expect(attrs).not.toHaveProperty('active');
            expect(attrs).not.toHaveProperty('realmId');
        });

        it('should evaluate USER_SELF_MANAGE against the stored row realm', async () => {
            const realmId = randomUUID();
            const entity = repository.seed(createFakeUser({ name: 'self-realm-user', realmId }));

            const actor = createSelfActor(entity.id);

            denyOnlyUserUpdate(actor);

            await service.update(entity.id, { displayName: 'Updated' }, actor);

            const selfManageCall = actor.permissionEvaluator.evaluateCalls.find(
                (c) => c.name === PermissionName.USER_SELF_MANAGE,
            );

            expect(selfManageCall!.data!.get(BuiltInPolicyType.REALM_MATCH)).toEqual(realmId);
        });

        it('should throw when non-self user lacks USER_UPDATE', async () => {
            const entity = repository.seed(createFakeUser({ name: 'other-user' }));

            const actor = createSelfActor(randomUUID());

            denyOnlyUserUpdate(actor);

            await expect(
                service.update(entity.id, { displayName: 'forbidden' }, actor),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        // a USER_UPDATE grant restricted away from the actor's own row, and a
        // self-manage policy denying `active` (#4063)
        describe('through a restricted USER_UPDATE grant', () => {
            const restrictUserUpdate = (actor: FakeActorContext, userId: string) => {
                actor.permissionEvaluator.setBehavior((call) => {
                    if (call.method !== 'evaluate') {
                        return;
                    }

                    if (call.ctx.name === PermissionName.USER_UPDATE) {
                        const attributes = call.ctx.data?.get<Partial<User>>(BuiltInPolicyType.ATTRIBUTES);

                        if (attributes?.id === userId) {
                            throw PermissionError.denied('bound to another user');
                        }

                        return;
                    }

                    if (call.ctx.name !== PermissionName.USER_SELF_MANAGE) {
                        return;
                    }

                    const names = call.ctx.data?.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES);

                    if (names?.includes('active')) {
                        throw PermissionError.denied('active');
                    }
                });
            };

            it('should self-edit an allowed field', async () => {
                const entity = repository.seed(createFakeUser({ name: 'self-restricted' }));
                const actor = createSelfActor(entity.id);

                restrictUserUpdate(actor, entity.id);

                const result = await service.update(entity.id, { displayName: 'Updated' }, actor);

                expect(result.displayName).toBe('Updated');
                expect(actor.permissionEvaluator.evaluateCalls).toContainEqual(
                    expect.objectContaining({ name: PermissionName.USER_SELF_MANAGE }),
                );
            });

            it('should refuse a denied field', async () => {
                const entity = repository.seed(createFakeUser({ name: 'self-restricted-denied', active: true }));
                const actor = createSelfActor(entity.id);

                restrictUserUpdate(actor, entity.id);

                await expect(service.update(entity.id, { active: false }, actor))
                    .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
                expect((await repository.findOneById(entity.id))!.active).toBe(true);
            });

            it('should still refuse the grant on another user', async () => {
                const entity = repository.seed(createFakeUser({ name: 'other-restricted' }));
                const actor = createSelfActor(randomUUID());

                restrictUserUpdate(actor, entity.id);

                await expect(service.update(entity.id, { displayName: 'forbidden' }, actor))
                    .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            });
        });

        it('should throw when actor lacks both USER_UPDATE and USER_SELF_MANAGE', async () => {
            const entity = repository.seed(createFakeUser({ name: 'self-user' }));

            const actor = createSelfActor(entity.id);

            actor.permissionEvaluator.denyAll();

            await expect(
                service.update(entity.id, { displayName: 'forbidden' }, actor),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('name-lock protection', () => {
        it('should prevent name change when nameLocked is true and not unlocked', async () => {
            const entity = repository.seed(createFakeUser({
                name: 'locked-name',
                nameLocked: true,
            }));

            const result = await service.update(
                entity.id,
                { name: 'new-name' },
                createAllowAllActor(),
            );

            expect(result.name).toBe('locked-name');
        });

        it('should allow name change when nameLocked is explicitly set to false', async () => {
            const entity = repository.seed(createFakeUser({
                name: 'locked-name',
                nameLocked: true,
            }));

            const result = await service.update(
                entity.id,
                {
                    name: 'new-name',
                    nameLocked: false,
                },
                createAllowAllActor(),
            );

            expect(result.name).toBe('new-name');
            expect(result.nameLocked).toBe(false);
        });

        it('should prevent name change when re-locking with nameLocked: true', async () => {
            const entity = repository.seed(createFakeUser({
                name: 'locked-name',
                nameLocked: true,
            }));

            const result = await service.update(
                entity.id,
                {
                    name: 'new-name',
                    nameLocked: true,
                },
                createAllowAllActor(),
            );

            expect(result.name).toBe('locked-name');
        });

        it('should allow name change when name was not locked', async () => {
            const entity = repository.seed(createFakeUser({
                name: 'old-name',
                nameLocked: false,
            }));

            const result = await service.update(
                entity.id,
                { name: 'new-name' },
                createAllowAllActor(),
            );

            expect(result.name).toBe('new-name');
        });
    });

    describe('delete', () => {
        it('should delete an existing user', async () => {
            const entity = repository.seed(createFakeUser());
            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should revoke every session of the user before removing it', async () => {
            const sessionManager = new FakeSessionManager();
            const entity = repository.seed(createFakeUser());
            const session = await sessionManager.create({ sub: entity.id, subKind: 'user' });

            service = new UserService({
                repository,
                realmRepository,
                sessionManager,
            });

            await service.delete(entity.id, createAllowAllActor());

            expect(sessionManager.revokeByOwnerCalls).toEqual([{ sub: entity.id, subKind: 'user' }]);
            expect(await sessionManager.findOneById(session.id)).toBeNull();
        });

        it('should keep the user when a session could not be revoked', async () => {
            const sessionManager = new FakeSessionManager();
            const entity = repository.seed(createFakeUser());

            sessionManager.revokeByOwnerFailures = ['f3b0dc71-0000-4000-8000-000000000001'];

            service = new UserService({
                repository,
                realmRepository,
                sessionManager,
            });

            await expect(service.delete(entity.id, createAllowAllActor())).rejects.toThrow(/could not be revoked/);
            expect(await repository.findOneById(entity.id)).not.toBeNull();
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.delete('non-existent-id', createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should prevent self-deletion', async () => {
            const entity = repository.seed(createFakeUser({ name: 'self-user' }));

            const actor = createSelfActor(entity.id);

            await expect(
                service.delete(entity.id, actor),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should call preCheck with USER_DELETE', async () => {
            const entity = repository.seed(createFakeUser());
            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);
            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.USER_DELETE });
        });

        it('should throw when actor lacks permission', async () => {
            const entity = repository.seed(createFakeUser());

            await expect(service.delete(entity.id, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('save (upsert)', () => {
        it('should create when entity not found', async () => {
            const {
                entity,
                created,
            } = await service.save(
                undefined,
                {
                    name: 'upserted-user',
                    email: 'upsert@example.com',
                },
                createAllowAllActor(),
            );

            expect(created).toBe(true);
            expect(entity.name).toBe('upserted-user');
        });

        it('should update when entity found', async () => {
            const entity = repository.seed(createFakeUser());

            const { created } = await service.save(
                entity.id,
                { displayName: 'updated' },
                createAllowAllActor(),
            );

            expect(created).toBe(false);
        });

        it('should refuse a realm key that does not resolve', async () => {
            const master = realmRepository.getMasterRealm();
            const entity = repository.seed(createFakeUser({ name: 'realm-scoped-user', realmId: master.id }));

            await expect(
                service.save(
                    'realm-scoped-user',
                    { displayName: 'changed', realmId: randomUUID() },
                    createAllowAllActor(),
                    { updateOnly: true },
                ),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

            expect((await repository.findOneById(entity.id))!.displayName).not.toBe('changed');
        });

        it('should throw NotFoundError with updateOnly when entity missing', async () => {
            await expect(
                service.save('non-existent-id', { name: 'test' }, createAllowAllActor(), { updateOnly: true }),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });
});
