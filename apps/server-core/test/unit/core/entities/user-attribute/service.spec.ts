/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { defineEntityQuery } from 'repoly';
import {
    IdentityType,
    PermissionName,
} from '@authup/core-kit';
import type { Realm, User, UserAttribute } from '@authup/core-kit';
import { eq } from '@rapiq/core';
import { applyQuery } from '@rapiq/adapter-memory';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ErrorCode, ValidationError } from '@authup/errors';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { ValidupError } from 'validup';
import { UserAttributeService } from '../../../../../src/core/entities/user-attribute/service.ts';
import type { ICondition } from '@rapiq/core';
import type { UserAttributeServiceContext } from '../../../../../src/core/entities/user-attribute/service.ts';
import { MemoryEntityRepository } from '@repoly/memory';
import { FakePermissionEvaluator, createAllowAllActor, createDenyAllActor } from '@authup/server-test-kit';
import type { FakeActorContext } from '@authup/server-test-kit';
import { createFakeUserAttribute } from '../../../../utils/domains/index.ts';

function createUserActor(userId: string, realmId?: string): FakeActorContext {
    const rId = realmId || randomUUID();

    return {
        permissionEvaluator: new FakePermissionEvaluator(),
        identity: {
            type: IdentityType.USER,
            data: {
                id: userId,
                realmId: rId,
                realm: {
                    id: rId,
                    name: 'test-realm',
                } as Realm,
            } as User,
        },
    };
}

/**
 * The actor holds exactly `names`: a gate naming several passes when any
 * of them is held.
 */
function holdOnly(actor: FakeActorContext, names: string[]) : void {
    actor.permissionEvaluator.setBehavior((call) => {
        const requested = Array.isArray(call.ctx.name) ? call.ctx.name : [call.ctx.name];

        const held = requested.some((name) => names.includes(name));

        if (!held) {
            throw PermissionError.denied('test');
        }
    });
}

describe('core/entities/user-attribute/service', () => {
    let repository: MemoryEntityRepository<UserAttribute>;
    let service: UserAttributeService;
    // The realm each known user lives in: what the join-column validation
    // loads onto `data.user` from `data.userId`, and nothing else.
    let userRealms: Map<string, string>;
    let userNames: Map<string, string>;
    let userRepository: UserAttributeServiceContext['userRepository'];

    const readUser = (id: string) => ({
        id,
        name: userNames.get(id) ?? 'someone',
        realmId: userRealms.get(id) ?? randomUUID(),
    } as User);

    beforeEach(() => {
        repository = new MemoryEntityRepository<UserAttribute>({ defaults: { realmId: randomUUID() } });
        userRealms = new Map();
        userNames = new Map();
        repository.onValidateRelations((data: Record<string, any>) => {
            if (data.userId) {
                data.user = {
                    id: data.userId,
                    realmId: userRealms.get(data.userId) ?? randomUUID(),
                };
            }
        });
        userRepository = {
            findManyBy: async (where) => {
                const { value } = where as ICondition & { value: string[] };

                return value.map((id) => readUser(id));
            },
            // the hidden columns this read selects on top of a plain one
            findOneByWithEmail: async ({ id }) => ({
                ...readUser(id),
                email: `${id}@example.com`,
                resetHash: 'digest',
                resetExpires: 'soon',
            }),
        };
        service = new UserAttributeService({ repository, userRepository });
    });

    describe('getMany', () => {
        it('should return entities when actor has permission', async () => {
            repository.seed([
                createFakeUserAttribute({ userId: randomUUID() }),
            ]);

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(1);
        });

        it('should filter out entities that fail canManageUserAttribute', async () => {
            const userId = randomUUID();
            const otherId = randomUUID();

            repository.seed([
                createFakeUserAttribute({
                    name: 'mine',
                    userId,
                }),
                createFakeUserAttribute({
                    name: 'other',
                    userId: otherId,
                }),
            ]);

            const actor = createUserActor(userId);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.method === 'evaluateOneOf') {
                    throw PermissionError.denied('test');
                }
            });

            const result = await service.getMany({}, actor);

            expect(result.data).toHaveLength(1);
            expect(result.data[0].name).toBe('mine');
            expect(result.meta.total).toBe(2);
        });

        it('should throw when actor lacks permission', async () => {
            await expect(service.getMany({}, createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should read foreign rows with USER_READ alone', async () => {
            const [own, foreign] = repository.seed([
                createFakeUserAttribute({ name: 'mine', userId: randomUUID() }),
                createFakeUserAttribute({ name: 'other', userId: randomUUID() }),
            ]);

            const actor = createUserActor(randomUUID());

            holdOnly(actor, [PermissionName.USER_READ]);

            const result = await service.getMany({}, actor);

            expect(result.data.map((row) => row.id).sort()).toEqual([own.id, foreign.id].sort());
            expect(actor.permissionEvaluator.evaluateOneOfCalls.map((call) => call.name))
                .toEqual([
                    [PermissionName.USER_READ, PermissionName.USER_UPDATE],
                    [PermissionName.USER_READ, PermissionName.USER_UPDATE],
                ]);
        });

        it('should still read foreign rows with USER_UPDATE alone', async () => {
            repository.seed([
                createFakeUserAttribute({ userId: randomUUID() }),
            ]);

            const actor = createUserActor(randomUUID());

            holdOnly(actor, [PermissionName.USER_UPDATE]);

            const result = await service.getMany({}, actor);

            expect(result.data).toHaveLength(1);
        });

        it('composes ownership with a compiled USER_UPDATE conditional as WHERE and skips per-row evaluation', async () => {
            const userId = randomUUID();
            const realmId = randomUUID();

            // the own row lives OUTSIDE the compiled realm condition — only the
            // ownership OR-term can include it
            const [own, foreignSameRealm, foreignOtherRealm] = repository.seed([
                createFakeUserAttribute({
                    name: 'mine',
                    userId,
                    realmId: randomUUID(),
                }),
                createFakeUserAttribute({
                    name: 'same-realm',
                    userId: randomUUID(),
                    realmId,
                }),
                createFakeUserAttribute({
                    name: 'other-realm',
                    userId: randomUUID(),
                    realmId: randomUUID(),
                }),
            ]);

            const actor = createUserActor(userId);

            actor.permissionEvaluator.setCompileResult({
                verdict: 'conditional',
                condition: eq('realmId', realmId),
            });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            // the foreign leg compiles USER_READ or USER_UPDATE; USER_SELF_MANAGE's
            // denylist policy is non-lowerable and the self leg is the ownership term
            expect(actor.permissionEvaluator.compileCalls)
                .toEqual([{
                    name: [PermissionName.USER_READ, PermissionName.USER_UPDATE],
                    realmAttributeName: 'realmId',
                }]);

            // replay the query the
            // service built over the seeded rows instead
            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, [own, foreignSameRealm, foreignOtherRealm]);

            expect(applied.data.map((row) => row.id).sort())
                .toEqual([own.id, foreignSameRealm.id].sort());

            expect(actor.permissionEvaluator.evaluateCalls).toHaveLength(0);
        });

        it('restricts to own rows on a compiled deny', async () => {
            const userId = randomUUID();

            const [own, foreign] = repository.seed([
                createFakeUserAttribute({
                    name: 'mine',
                    userId,
                }),
                createFakeUserAttribute({
                    name: 'other',
                    userId: randomUUID(),
                }),
            ]);

            const actor = createUserActor(userId);

            actor.permissionEvaluator.setCompileResult({ verdict: 'deny' });

            const spy = vi.spyOn(repository, 'findMany');

            await service.getMany({}, actor);

            const query = defineEntityQuery(spy.mock.calls[0]![0]);
            const applied = applyQuery(query, [own, foreign]);

            expect(applied.data.map((row) => row.id)).toEqual([own.id]);
            expect(actor.permissionEvaluator.evaluateCalls).toHaveLength(0);
        });
    });

    describe('getOne', () => {
        it('should return entity when actor can manage', async () => {
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID() }));
            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should throw ForbiddenError when actor cannot manage', async () => {
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID() }));

            const actor = createUserActor(randomUUID());

            actor.permissionEvaluator.deny('evaluateOneOf');

            await expect(service.getOne(entity.id, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should read a foreign row with USER_READ alone, gated on its record realm', async () => {
            const realmId = randomUUID();
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID(), realmId }));

            const actor = createUserActor(randomUUID());

            holdOnly(actor, [PermissionName.USER_READ]);

            const result = await service.getOne(entity.id, actor);

            expect(result.id).toBe(entity.id);
            expect(actor.permissionEvaluator.evaluateOneOfCalls).toHaveLength(1);
            expect(actor.permissionEvaluator.evaluateOneOfCalls[0]!.name)
                .toEqual([PermissionName.USER_READ, PermissionName.USER_UPDATE]);
            expect(actor.permissionEvaluator.evaluateOneOfCalls[0]!.data!.get(BuiltInPolicyType.REALM_MATCH)).toEqual(realmId);
        });

        it('should still read a foreign row with USER_UPDATE alone', async () => {
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID() }));

            const actor = createUserActor(randomUUID());

            holdOnly(actor, [PermissionName.USER_UPDATE]);

            const result = await service.getOne(entity.id, actor);

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.getOne('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('create', () => {
        // a property is a user field: a row of its name would never reach the
        // claims, so an old client writing the preference as a row is told
        it.each(['locale', 'colorMode'])('should refuse a row named %s', async (name) => {
            await expect(service.create({
                name,
                value: 'dark',
                userId: randomUUID(),
            }, createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should accept any other name', async () => {
            const result = await service.create({
                name: 'theme',
                value: 'anything at all',
                userId: randomUUID(),
            }, createAllowAllActor());

            expect(result.value).toBe('anything at all');
        });

        it('should accept a value nested deeper than a self write may project under USER_UPDATE', async () => {
            let value: Record<string, any> = { leaf: true };

            for (let i = 0; i < 40; i++) {
                value = { level: value };
            }

            const result = await service.create({
                name: 'deep',
                value,
                userId: randomUUID(),
            }, createAllowAllActor());

            expect(result.value).toEqual(value);
            await expect(service.delete(result.id, createAllowAllActor())).resolves.toBeDefined();
        });

        it('should never take the id or timestamps from the body on create', async () => {
            const foreign = repository.seed(createFakeUserAttribute({
                name: 'foreign',
                value: 'kept',
                userId: randomUUID(),
            }));
            const snapshot = { ...foreign };
            const createdAt = '2000-01-01T00:00:00.000Z';

            const result = await service.create({
                id: foreign.id,
                name: 'own',
                value: 'v',
                userId: randomUUID(),
                createdAt,
                updatedAt: createdAt,
            }, createAllowAllActor());

            expect(result.id).not.toBe(foreign.id);
            expect(result.createdAt).not.toBe(createdAt);
            expect(result.updatedAt).not.toBe(createdAt);
            expect(await repository.findOneBy({ id: foreign.id })).toEqual(snapshot);
        });

        it('should create entity with user from join data', async () => {
            const userRealmId = randomUUID();
            const userId = randomUUID();

            userRealms.set(userId, userRealmId);

            const result = await service.create({
                name: 'new-attr',
                value: 'val',
                userId,
            }, createAllowAllActor());

            expect(result.id).toBeDefined();
            expect(result.realmId).toBe(userRealmId);
        });

        // A body-supplied `user` object is never the owner: without a
        // `userId` the join-column validation has nothing to resolve it from
        // and would keep it verbatim, so its `realmId` would gate USER_UPDATE
        // against a realm of the caller's choosing.
        // Only the id is taken: the object's own `realmId` must never reach the
        // gate, so the realm comes from the row the join-column validation
        // loads. Ignoring the object outright is NOT an option -- that leaves
        // no target, which turns the self branch true and writes the row onto
        // the CALLER under a 201.
        it('should take the owner id from a caller-supplied user object and the realm from the row', async () => {
            const actor = createUserActor(randomUUID(), randomUUID());
            const targetId = randomUUID();
            const targetRealmId = randomUUID();

            userRealms.set(targetId, targetRealmId);

            const result = await service.create({
                name: 'language',
                value: 'de',
                user: {
                    id: targetId,
                    realmId: randomUUID(),
                },
            }, actor);

            expect(result.userId).toBe(targetId);
            expect(result.realmId).toBe(targetRealmId);
            expect(actor.permissionEvaluator.evaluateCalls[0].data?.get(BuiltInPolicyType.REALM_MATCH)).toBe(targetRealmId);
        });

        it('should let an explicit userId win over the user object', async () => {
            const actor = createUserActor(randomUUID(), randomUUID());
            const targetId = randomUUID();
            const targetRealmId = randomUUID();

            userRealms.set(targetId, targetRealmId);

            const result = await service.create({
                name: 'language',
                value: 'de',
                userId: targetId,
                user: { id: randomUUID() },
            }, actor);

            expect(result.userId).toBe(targetId);
            expect(result.realmId).toBe(targetRealmId);
        });

        // Saying `user` at all has to mean naming one, or the drop lands the
        // row on the caller with no sign that the named owner was lost.
        it('should refuse a user object that names no id', async () => {
            const actor = createUserActor(randomUUID(), randomUUID());

            await expect(service.create({
                name: 'language',
                value: 'de',
                user: { realmId: randomUUID() },
            }, actor)).rejects.toThrow(ValidationError);

            expect(actor.permissionEvaluator.evaluateCalls).toHaveLength(0);
        });

        it('should keep taking the owner from userId, with the realm of the stored row', async () => {
            const actor = createUserActor(randomUUID(), randomUUID());
            const targetId = randomUUID();
            const targetRealmId = randomUUID();

            userRealms.set(targetId, targetRealmId);

            const result = await service.create({
                name: 'language',
                value: 'de',
                userId: targetId,
            }, actor);

            expect(result.userId).toBe(targetId);
            expect(result.realmId).toBe(targetRealmId);
            expect(actor.permissionEvaluator.evaluateCalls[0].data?.get(BuiltInPolicyType.REALM_MATCH)).toBe(targetRealmId);
        });

        it('should default userId from actor identity when no user provided', async () => {
            const userId = randomUUID();
            const realmId = randomUUID();
            const actor = createUserActor(userId, realmId);

            const result = await service.create({
                name: 'attr',
                value: 'val',
            }, actor);

            expect(result.userId).toBe(userId);
            expect(result.realmId).toBe(realmId);
        });

        it('should throw BadRequestError when no userId and no user identity', async () => {
            const actor = createAllowAllActor();

            actor.identity = undefined;

            await expect(
                service.create({
                    name: 'attr',
                    value: 'val',
                }, actor),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({
                    name: 'attr',
                    value: 'val',
                }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should evaluate USER_SELF_MANAGE with key-value mapping when actor lacks USER_UPDATE on self-create', async () => {
            const userId = randomUUID();
            const realmId = randomUUID();
            const actor = createUserActor(userId, realmId);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.ctx.name === PermissionName.USER_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await service.create({
                name: 'theme',
                value: 'dark',
                userId,
            }, actor);

            const selfManageCalls = actor.permissionEvaluator.evaluateCalls.filter(
                (c) => c.name === PermissionName.USER_SELF_MANAGE,
            );

            expect(selfManageCalls).toHaveLength(1);

            const attributes = selfManageCalls[0].data?.get('attributes');

            expect(attributes).toEqual({ attributes: { theme: 'dark' } });
        });

        it('should take the self-manage path when userId names the actor', async () => {
            const userId = randomUUID();
            const realmId = randomUUID();
            const actor = createUserActor(userId, realmId);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.ctx.name === PermissionName.USER_UPDATE) {
                    throw PermissionError.denied('test');
                }
            });

            await service.create({
                name: 'theme',
                value: 'dark',
                userId,
            }, actor);

            const selfManageCalls = actor.permissionEvaluator.evaluateCalls.filter(
                (c) => c.name === PermissionName.USER_SELF_MANAGE,
            );

            expect(selfManageCalls).toHaveLength(1);

            const attributes = selfManageCalls[0].data?.get('attributes');

            expect(attributes).toEqual({ attributes: { theme: 'dark' } });
        });

        it('should evaluate USER_UPDATE for non-self-create even with user identity', async () => {
            const userId = randomUUID();
            const otherUserId = randomUUID();
            const realmId = randomUUID();
            const actor = createUserActor(userId, realmId);

            await service.create({
                name: 'theme',
                value: 'dark',
                userId: otherUserId,
                user: { realmId },
            }, actor);

            const updateCalls = actor.permissionEvaluator.evaluateCalls.filter(
                (c) => c.name === PermissionName.USER_UPDATE,
            );

            expect(updateCalls).toHaveLength(1);

            const selfManageCalls = actor.permissionEvaluator.evaluateCalls.filter(
                (c) => c.name === PermissionName.USER_SELF_MANAGE,
            );

            expect(selfManageCalls).toHaveLength(0);
        });
    });

    describe('update', () => {
        it('should update an existing attribute', async () => {
            const entity = repository.seed(createFakeUserAttribute({
                name: 'old',
                value: 'old-val',
                userId: randomUUID(),
            }));

            const result = await service.update(entity.id, { value: 'new-val' }, createAllowAllActor());

            expect(result.value).toBe('new-val');
        });

        it('should keep the route row id when the body names another', async () => {
            const ownerId = randomUUID();
            const entity = repository.seed(createFakeUserAttribute({
                name: 'own',
                value: 'v',
                userId: ownerId,
            }));
            const foreign = repository.seed(createFakeUserAttribute({
                name: 'foreign',
                value: 'kept',
                userId: randomUUID(),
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
            expect(result.userId).toBe(ownerId);
            expect(result.value).toBe('new');
            expect(result.createdAt).not.toBe(createdAt);
            expect(await repository.findOneBy({ id: foreign.id })).toEqual(snapshot);
        });

        it('should preEvaluate USER_UPDATE to gate access', async () => {
            const entity = repository.seed(createFakeUserAttribute({
                value: 'val',
                userId: randomUUID(),
            }));

            const actor = createAllowAllActor();

            await service.update(entity.id, { value: 'new' }, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.USER_UPDATE });
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update('non-existent-id', { value: 'x' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw ForbiddenError when actor cannot manage', async () => {
            const entity = repository.seed(createFakeUserAttribute({
                value: 'val',
                userId: randomUUID(),
            }));

            const actor = createUserActor(randomUUID());

            actor.permissionEvaluator.deny('evaluate');

            await expect(service.update(entity.id, { value: 'new' }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('ignores a caller-supplied realmId (no USER_UPDATE gate bypass)', async () => {
            const entity = repository.seed(createFakeUserAttribute({
                value: 'val',
                userId: randomUUID(),
                realmId: 'realm-b',
            } as Partial<UserAttribute>));
            const actor = createAllowAllActor();

            actor.permissionEvaluator.setBehavior((call) => {
                if (!(call.method === 'evaluate' && call.ctx.name === PermissionName.USER_UPDATE)) {
                    return;
                }

                const realm = call.ctx.data?.has(BuiltInPolicyType.REALM_MATCH) ?
                    call.ctx.data.get(BuiltInPolicyType.REALM_MATCH) :
                    undefined;

                if (typeof realm !== 'undefined' && realm !== 'realm-a') {
                    throw PermissionError.denied('realm');
                }
            });

            // The actor supplies their own realm to gate the write against it; it must be
            // ignored, so USER_UPDATE still evaluates against the user realm (realm-b).
            await expect(
                service.update(entity.id, { value: 'x', realmId: 'realm-a' }, actor),
            ).rejects.toBeInstanceOf(PermissionError);
        });

        it('treats the owner user as immutable on self-manage (cannot reassign to another user)', async () => {
            const ownerId = randomUUID();
            const entity = repository.seed(createFakeUserAttribute({ userId: ownerId, value: 'v' }));
            // the owner, forced onto the self-manage path (lacks USER_UPDATE)
            const actor = createUserActor(ownerId);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.ctx.name === PermissionName.USER_UPDATE) {
                    throw PermissionError.denied('no user_update');
                }
            });

            const result = await service.update(entity.id, { value: 'x', userId: randomUUID() }, actor);

            expect(result.userId).toBe(ownerId);
        });

        // #3654: a grant restricted to some attribute names must hold for the
        // stored row AND the renamed one.
        describe('restricted USER_UPDATE grant', () => {
            let actor: FakeActorContext;

            beforeEach(() => {
                actor = createAllowAllActor();
                actor.permissionEvaluator.setBehavior((call) => {
                    if (call.method !== 'evaluate' || call.ctx.name !== PermissionName.USER_UPDATE) {
                        return;
                    }

                    const attributes = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) as Partial<User>;

                    const hasForeignName = Object.keys(attributes.attributes ?? {}).some((key) => !key.startsWith('app-'));

                    if (hasForeignName) {
                        throw PermissionError.denied('name');
                    }
                });
            });

            it('should refuse renaming an unreachable row into reach', async () => {
                const entity = repository.seed(createFakeUserAttribute({
                    name: 'other',
                    value: 'v',
                    userId: randomUUID(),
                }));

                await expect(service.update(entity.id, { name: 'app-theme' }, actor))
                    .rejects.toBeInstanceOf(PermissionError);
            });

            it('should allow updating a row that stays in reach', async () => {
                const entity = repository.seed(createFakeUserAttribute({
                    name: 'app-theme',
                    value: 'v',
                    userId: randomUUID(),
                }));

                const result = await service.update(entity.id, { value: 'w' }, actor);

                expect(result.value).toBe('w');
            });

            it('should refuse renaming a reachable row out of reach', async () => {
                const entity = repository.seed(createFakeUserAttribute({
                    name: 'app-theme',
                    value: 'v',
                    userId: randomUUID(),
                }));

                await expect(service.update(entity.id, { name: 'other' }, actor))
                    .rejects.toBeInstanceOf(PermissionError);
            });
        });
    });

    describe('a grant policy written against the user', () => {
        const protectedId = randomUUID();
        const otherId = randomUUID();

        let actor: FakeActorContext;

        beforeEach(() => {
            userNames.set(protectedId, 'protected');

            // `{ query: { name: 'protected' }, invert: true }` on every grant
            actor = createAllowAllActor();
            actor.permissionEvaluator.setBehavior((call) => {
                const record = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) as Record<string, any> | undefined;

                if (!record) {
                    return;
                }

                expect(record).not.toHaveProperty('resetHash');
                expect(record).not.toHaveProperty('resetExpires');

                if (record.name === 'protected') {
                    throw PermissionError.denied('protected user');
                }
            });
        });

        it('should refuse every write and read of a user the policy excludes', async () => {
            const entity = repository.seed(createFakeUserAttribute({ name: 'tier', userId: protectedId }));

            await expect(service.create({
                name: 'tier',
                value: 'x',
                userId: protectedId,
            }, actor)).rejects.toBeInstanceOf(PermissionError);
            await expect(service.update(entity.id, { value: 'x' }, actor)).rejects.toBeInstanceOf(PermissionError);
            await expect(service.delete(entity.id, actor)).rejects.toBeInstanceOf(PermissionError);
            await expect(service.getOne(entity.id, actor)).rejects.toBeInstanceOf(PermissionError);
            expect((await service.getMany({}, actor)).data).toHaveLength(0);
        });

        it('should not mistake the attribute name for the user name', async () => {
            const created = await service.create({
                name: 'protected',
                value: 'x',
                userId: otherId,
            }, actor);

            expect((await service.getOne(created.id, actor)).name).toBe('protected');
            expect((await service.getMany({}, actor)).data).toHaveLength(1);
        });
    });

    describe('name and value shape', () => {
        it.each([
            ['an array', ['email']],
            ['a number', 1],
            ['an object', { name: 'email' }],
            ['null', null],
            ['an empty string', ' '.repeat(3)],
            ['an overlong string', 'a'.repeat(256)],
        ])('should refuse %s as the name on create', async (_label, name) => {
            await expect(service.create({
                name,
                value: 'foo@bar.com',
                userId: randomUUID(),
            }, createAllowAllActor())).rejects.toBeInstanceOf(ValidupError);

            expect(repository.getAll()).toHaveLength(0);
        });

        it('should refuse a missing name on create', async () => {
            await expect(service.create({ value: 'v', userId: randomUUID() }, createAllowAllActor()))
                .rejects.toBeInstanceOf(ValidupError);
        });

        it.each([
            ['an array', ['email']],
            ['null', null],
            ['a number', 1],
        ])('should refuse %s as the name on update', async (_label, name) => {
            const entity = repository.seed(createFakeUserAttribute({
                name: 'own',
                value: 'v',
                userId: randomUUID(),
            }));
            const snapshot = { ...entity };

            await expect(service.update(entity.id, { name }, createAllowAllActor()))
                .rejects.toBeInstanceOf(ValidupError);

            expect(await repository.findOneBy({ id: entity.id })).toEqual(snapshot);
        });

        it('should refuse null as the value', async () => {
            await expect(service.create({
                name: 'attr',
                value: null,
                userId: randomUUID(),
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
                userId: randomUUID(),
            }, createAllowAllActor());

            expect(result.value).toEqual(value);

            await expect(service.update(result.id, { value }, createAllowAllActor()))
                .resolves.toMatchObject({ value });
        });
    });

    describe('delete', () => {
        it('should delete an existing attribute', async () => {
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID() }));

            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(service.delete('non-existent-id', createAllowAllActor())).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should allow self-manage for own attributes', async () => {
            const userId = randomUUID();
            const entity = repository.seed(createFakeUserAttribute({
                name: 'my-attr',
                userId,
            }));

            const actor = createUserActor(userId);
            const result = await service.delete(entity.id, actor);

            expect(result.id).toBe(entity.id);
        });

        it('should throw ForbiddenError when actor cannot manage others attributes', async () => {
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID() }));

            const actor = createUserActor(randomUUID());

            actor.permissionEvaluator.deny('evaluate');

            await expect(service.delete(entity.id, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should refuse deleting a foreign row with USER_READ and USER_SELF_MANAGE', async () => {
            const entity = repository.seed(createFakeUserAttribute({ userId: randomUUID() }));

            const actor = createUserActor(randomUUID());

            holdOnly(actor, [PermissionName.USER_READ, PermissionName.USER_SELF_MANAGE]);

            await expect(service.delete(entity.id, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(repository.findOneBy({ id: entity.id })).resolves.toBeTruthy();
        });
    });

    // the self-manage policy denies `attributes.tier`; a USER_UPDATE grant,
    // where held, is restricted to rows of another user (#4055 review)
    describe('self writes judged by the self-manage policy', () => {
        const userId = randomUUID();

        function createSelfActor(options: { updateGrant: 'none' | 'restricted' | 'unrestricted' }): FakeActorContext {
            const actor = createUserActor(userId);

            actor.permissionEvaluator.setBehavior((call) => {
                if (call.ctx.name === PermissionName.USER_UPDATE) {
                    if (options.updateGrant === 'none') {
                        throw PermissionError.denied('test');
                    }

                    const attributes = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) as Partial<User> | undefined;

                    if (
                        call.method === 'evaluate' &&
                        options.updateGrant === 'restricted' &&
                        attributes?.id === userId
                    ) {
                        throw PermissionError.denied('bound to another user');
                    }

                    return;
                }

                if (call.ctx.name !== PermissionName.USER_SELF_MANAGE || call.method !== 'evaluate') {
                    return;
                }

                const names = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTE_NAMES) as string[] | undefined;

                if (names?.includes('attributes.tier') || names?.includes('attributes.app')) {
                    throw PermissionError.denied('attributes.tier');
                }
            });

            return actor;
        }

        function seedOwn(name: string): UserAttribute {
            return repository.seed(createFakeUserAttribute({
                name,
                value: 'v',
                userId,
            }));
        }

        it('should refuse renaming a denied key away', async () => {
            const entity = seedOwn('tier');

            await expect(service.update(entity.id, { name: 'color' }, createSelfActor({ updateGrant: 'none' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it('should refuse renaming a key to a denied one', async () => {
            const entity = seedOwn('color');

            await expect(service.update(entity.id, { name: 'tier' }, createSelfActor({ updateGrant: 'none' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it.each([
            ['an object', { v: 'gold' }],
            ['an empty object', {}],
            ['a nested object', { level: { v: 'gold' } }],
        ])('should refuse creating a denied key holding %s', async (_label, value) => {
            await expect(service.create({ name: 'tier', value }, createSelfActor({ updateGrant: 'none' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it('should refuse renaming a key into a denied one holding an object', async () => {
            const entity = seedOwn('color');

            await expect(service.update(entity.id, { name: 'tier', value: {} }, createSelfActor({ updateGrant: 'none' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it('should refuse creating a dotted key below a denied namespace', async () => {
            await expect(service.create({ name: 'app.theme', value: 'dark' }, createSelfActor({ updateGrant: 'none' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it('should refuse renaming a key to a dotted key below a denied namespace', async () => {
            const entity = seedOwn('color');

            await expect(service.update(entity.id, { name: 'app.theme' }, createSelfActor({ updateGrant: 'none' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it('should create an allowed key holding an object', async () => {
            const result = await service.create({ name: 'other', value: { v: 'gold' } }, createSelfActor({ updateGrant: 'none' }));

            expect(result.name).toBe('other');
        });

        it('should rename between allowed keys', async () => {
            const entity = seedOwn('color');

            const result = await service.update(entity.id, { name: 'theme' }, createSelfActor({ updateGrant: 'none' }));

            expect(result.name).toBe('theme');
        });

        it('should refuse deleting a denied key through a restricted USER_UPDATE grant', async () => {
            const entity = seedOwn('tier');

            await expect(service.delete(entity.id, createSelfActor({ updateGrant: 'restricted' })))
                .rejects.toBeInstanceOf(PermissionError);
            expect(await repository.findOneBy({ id: entity.id })).toBeTruthy();
        });

        it('should delete an allowed key through a restricted USER_UPDATE grant', async () => {
            const entity = seedOwn('color');

            await service.delete(entity.id, createSelfActor({ updateGrant: 'restricted' }));

            expect(await repository.findOneBy({ id: entity.id })).toBeFalsy();
        });

        describe('every verb through a restricted USER_UPDATE grant (#4063)', () => {
            const actor = () => createSelfActor({ updateGrant: 'restricted' });

            it('should create, update and delete an allowed key', async () => {
                const created = await service.create({ name: 'color', value: 'red' }, actor());

                expect(created.userId).toBe(userId);

                const updated = await service.update(created.id, { name: 'theme', value: 'dark' }, actor());

                expect(updated.name).toBe('theme');

                await service.delete(created.id, actor());

                expect(await repository.findOneBy({ id: created.id })).toBeFalsy();
            });

            it('should refuse creating, updating and deleting a denied key', async () => {
                await expect(service.create({ name: 'tier', value: 'gold' }, actor()))
                    .rejects.toBeInstanceOf(PermissionError);

                const own = seedOwn('color');

                await expect(service.update(own.id, { name: 'tier' }, actor()))
                    .rejects.toBeInstanceOf(PermissionError);

                const denied = seedOwn('tier');

                await expect(service.delete(denied.id, actor()))
                    .rejects.toBeInstanceOf(PermissionError);
                expect(await repository.findOneBy({ id: denied.id })).toBeTruthy();
            });
        });

        it('should delete a denied key through an unrestricted USER_UPDATE grant', async () => {
            const entity = seedOwn('tier');

            await service.delete(entity.id, createSelfActor({ updateGrant: 'unrestricted' }));

            expect(await repository.findOneBy({ id: entity.id })).toBeFalsy();
        });

        it('should refuse updating a denied key through a restricted USER_UPDATE grant', async () => {
            const entity = seedOwn('tier');

            await expect(service.update(entity.id, { value: 'w' }, createSelfActor({ updateGrant: 'restricted' })))
                .rejects.toBeInstanceOf(PermissionError);
        });

        it('should update an allowed key through a restricted USER_UPDATE grant', async () => {
            const entity = seedOwn('color');

            const result = await service.update(entity.id, { value: 'w' }, createSelfActor({ updateGrant: 'restricted' }));

            expect(result.value).toBe('w');
        });

        it('should update a denied key through an unrestricted USER_UPDATE grant', async () => {
            const entity = seedOwn('tier');

            const result = await service.update(entity.id, { value: 'w' }, createSelfActor({ updateGrant: 'unrestricted' }));

            expect(result.value).toBe('w');
        });
    });

    describe('USER_READ alone', () => {
        it('should refuse creating, updating and deleting a foreign row', async () => {
            const targetUserId = randomUUID();
            const entity = repository.seed(createFakeUserAttribute({ userId: targetUserId }));

            const actor = createUserActor(randomUUID());

            holdOnly(actor, [PermissionName.USER_READ]);

            await expect(service.create({
                name: 'foo',
                value: 'bar',
                userId: targetUserId,
            }, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(service.update(entity.id, { value: 'changed' }, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(service.delete(entity.id, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });
});
