/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType, PermissionError, definePolicy } from '@authup/access';
import { ErrorCode, ValidationError } from '@authup/errors';
import { PermissionName } from '@authup/core-kit';
import type { Policy } from '@authup/core-kit';
import {
    FakePermissionEvaluator,
    createAllowAllActor,
    createDenyAllActor,
    createMasterRealmActor,
    createNonMasterRealmActor,
} from '@authup/server-test-kit';
import { createValidator } from '@validup/zod';
import { Container, defineSchema } from 'validup';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { z } from 'zod';
import { PolicyService } from '../../../../../src/core/entities/policy/service.ts';
import { PolicyTypeRegistry } from '../../../../../src/core/security/policy/registry.ts';
import { FakeClientRepository } from '../client/fake-repository.ts';
import { FakePathRepository } from '../path/fake-repository.ts';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { readEvaluatedRecordRealms } from '../../helpers/index.ts';
import { FakePolicyRepository } from './fake-repository.ts';
import { createFakePath } from '../../../../utils/domains/index.ts';
import { createFakeTimePolicy } from '../../../../utils/domains/policy.ts';

describe('core/entities/policy/service', () => {
    let repository: FakePolicyRepository;
    let realmRepository: FakeRealmRepository;
    let pathRepository: FakePathRepository;
    let service: PolicyService;

    beforeEach(() => {
        repository = new FakePolicyRepository();
        realmRepository = new FakeRealmRepository();
        pathRepository = new FakePathRepository();
        service = new PolicyService({
            repository,
            realmRepository,
            clientRepository: new FakeClientRepository(),
            pathRepository,
            policyTypes: new PolicyTypeRegistry(),
        });
    });

    function seed(name: string): Policy {
        return repository.seed({
            id: randomUUID(),
            name,
            type: BuiltInPolicyType.COMPOSITE,
            builtIn: false,
            invert: false,
            realmId: null,
        } as Policy);
    }

    describe('update with a restricted grant (#3654)', () => {
        function createRestrictedActor() {
            const permissionEvaluator = new FakePermissionEvaluator();

            permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluate' || call.ctx.name !== PermissionName.PERMISSION_UPDATE) {
                    return;
                }

                const attributes = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) as Partial<Policy>;

                if (!attributes?.name?.startsWith('reach-')) {
                    throw PermissionError.denied('test');
                }
            });

            return { permissionEvaluator };
        }

        it('should evaluate the stored and the updated row in the policy\'s realm', async () => {
            const realmId = randomUUID();
            const entity = repository.seed({
                id: randomUUID(),
                name: 'reach-a',
                type: BuiltInPolicyType.COMPOSITE,
                builtIn: false,
                invert: false,
                realmId,
            } as Policy);
            const actor = createAllowAllActor();

            await service.update(entity.id, { name: 'reach-b' }, actor);
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PERMISSION_UPDATE))
                .toEqual([realmId, realmId]);
        });

        it('should refuse moving an unreachable row into reach', async () => {
            const entity = seed('outside');

            await expect(
                service.update(entity.id, { name: 'reach-inside' }, createRestrictedActor()),
            ).rejects.toThrow(PermissionError);
            expect((await repository.findOneById(entity.id))?.name).toBe('outside');
        });

        it('should allow updating a row that stays in reach', async () => {
            const entity = seed('reach-a');

            const result = await service.update(entity.id, { name: 'reach-b' }, createRestrictedActor());

            expect(result.name).toBe('reach-b');
        });

        it('should refuse moving a reachable row out of reach', async () => {
            const entity = seed('reach-a');

            await expect(
                service.update(entity.id, { name: 'outside' }, createRestrictedActor()),
            ).rejects.toThrow(PermissionError);
            expect((await repository.findOneById(entity.id))?.name).toBe('reach-a');
        });
    });

    describe('parent authority', () => {
        function seedParent(name: string, extra: Partial<Policy> = {}): Policy {
            return repository.seed({
                id: randomUUID(),
                name,
                type: BuiltInPolicyType.COMPOSITE,
                builtIn: false,
                invert: false,
                realmId: null,
                ...extra,
            } as Policy);
        }

        function createRealmDenyingActor(deniedRealmId: string | null) {
            const permissionEvaluator = new FakePermissionEvaluator();

            permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluate') {
                    return;
                }

                if (call.ctx.data?.get(BuiltInPolicyType.REALM_MATCH) === deniedRealmId) {
                    throw PermissionError.denied('test');
                }
            });

            return { permissionEvaluator };
        }

        it('should refuse a built-in parent on create', async () => {
            const parent = seedParent('system-parent', { builtIn: true });

            await expect(service.create({
                name: 'attach-builtin',
                type: BuiltInPolicyType.COMPOSITE,
                parentId: parent.id,
            }, createAllowAllActor())).rejects.toThrow(ValidationError);
            expect(await repository.findOneBy({ name: 'attach-builtin' })).toBeNull();
        });

        it('should evaluate the update of the parent in the parent\'s realm on create', async () => {
            const realmId = randomUUID();
            const parent = seedParent('realm-parent', { realmId });
            const actor = createAllowAllActor();

            await service.create({
                name: 'attach-child',
                type: BuiltInPolicyType.COMPOSITE,
                realmId,
                parentId: parent.id,
            }, actor);

            const updates = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.PERMISSION_UPDATE);

            expect(updates).toHaveLength(1);
            expect(updates[0].data!.get(BuiltInPolicyType.REALM_MATCH)).toBe(realmId);
            expect((updates[0].data!.get(BuiltInPolicyType.ATTRIBUTES) as Policy).id).toBe(parent.id);
        });

        it('should refuse a parent the actor cannot update on create', async () => {
            const foreignRealmId = randomUUID();
            const parent = seedParent('foreign-parent', { realmId: foreignRealmId });

            await expect(service.create({
                name: 'attach-foreign',
                type: BuiltInPolicyType.COMPOSITE,
                realmId: randomUUID(),
                parentId: parent.id,
            }, createRealmDenyingActor(foreignRealmId))).rejects.toThrow(PermissionError);
            expect(await repository.findOneBy({ name: 'attach-foreign' })).toBeNull();
        });

        it('should keep a global child under a realm parent the actor can update', async () => {
            const realmId = randomUUID();
            const parent = seedParent('own-parent', { realmId });

            const entity = await service.create({
                name: 'global-child',
                type: BuiltInPolicyType.COMPOSITE,
                parentId: parent.id,
            }, createAllowAllActor());

            expect(entity.realmId).toBeNull();
            expect(entity.parentId).toBe(parent.id);
        });

        it('should refuse moving a policy under a parent the actor cannot update', async () => {
            const realmId = randomUUID();
            const foreignRealmId = randomUUID();
            const parent = seedParent('foreign-target', { realmId: foreignRealmId });
            const entity = seedParent('movable', { realmId });

            await expect(service.update(entity.id, { parentId: parent.id }, createRealmDenyingActor(foreignRealmId)))
                .rejects.toThrow(PermissionError);
            expect((await repository.findOneById(entity.id))?.parentId).toBeFalsy();
        });

        it('should refuse moving a policy under a built-in parent', async () => {
            const parent = seedParent('builtin-target', { builtIn: true });
            const entity = seedParent('movable-builtin', { realmId: randomUUID() });

            await expect(service.update(entity.id, { parentId: parent.id }, createAllowAllActor()))
                .rejects.toThrow(ValidationError);
            expect((await repository.findOneById(entity.id))?.parentId).toBeFalsy();
        });

        it('should refuse detaching a policy from a parent the actor cannot update', async () => {
            const realmId = randomUUID();
            const foreignRealmId = randomUUID();
            const parent = seedParent('foreign-source', { realmId: foreignRealmId });
            const entity = seedParent('attached', { realmId, parentId: parent.id });

            await expect(service.update(entity.id, { parentId: null }, createRealmDenyingActor(foreignRealmId)))
                .rejects.toThrow(PermissionError);
            expect((await repository.findOneById(entity.id))?.parentId).toBe(parent.id);
        });

        it('should not evaluate the parent when an update keeps it', async () => {
            const realmId = randomUUID();
            const parent = seedParent('kept-parent', { realmId: randomUUID() });
            const entity = seedParent('kept-child', { realmId, parentId: parent.id });
            const actor = createAllowAllActor();

            await service.update(entity.id, { parentId: parent.id, name: 'kept-child-renamed' }, actor);

            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PERMISSION_UPDATE))
                .toEqual([realmId, realmId]);
        });

        it('should evaluate the create of a nested child in the child\'s realm', async () => {
            const realmId = randomUUID();
            const foreignRealmId = randomUUID();

            await expect(service.create({
                name: 'nested-parent',
                type: BuiltInPolicyType.COMPOSITE,
                realmId,
                children: [{
                    name: 'nested-foreign-child',
                    type: BuiltInPolicyType.COMPOSITE,
                    realmId: foreignRealmId,
                }],
            }, createRealmDenyingActor(foreignRealmId))).rejects.toThrow(PermissionError);
            expect(await repository.findOneBy({ name: 'nested-parent' })).toBeNull();
        });
        it('should evaluate the authority over a built-in parent before refusing it', async () => {
            const parent = seedParent('system-parent-unauthorized', { builtIn: true });

            await expect(service.create({
                name: 'attach-builtin-unauthorized',
                type: BuiltInPolicyType.COMPOSITE,
                realmId: randomUUID(),
                parentId: parent.id,
            }, createRealmDenyingActor(null))).rejects.toThrow(PermissionError);
        });

        it('should refuse updating a built-in policy before evaluating its parent', async () => {
            const foreignRealmId = randomUUID();
            const parent = seedParent('builtin-update-target', { realmId: foreignRealmId });
            const entity = seedParent('builtin-update', { builtIn: true });

            await expect(service.update(entity.id, { parentId: parent.id }, createRealmDenyingActor(foreignRealmId)))
                .rejects.toThrow(ValidationError);
        });

        it('should detach a child from a built-in parent with authority over the parent', async () => {
            const parent = seedParent('builtin-source', { builtIn: true });
            const entity = seedParent('planted', { realmId: randomUUID(), parentId: parent.id });

            const updated = await service.update(entity.id, { parentId: null }, createAllowAllActor());

            expect(updated.parentId).toBeNull();
        });

        it('should move a child away from a built-in parent with authority over both parents', async () => {
            const realmId = randomUUID();
            const parent = seedParent('builtin-move-source', { builtIn: true });
            const target = seedParent('builtin-move-target', { realmId });
            const entity = seedParent('planted-movable', { realmId, parentId: parent.id });

            const updated = await service.update(entity.id, { parentId: target.id }, createAllowAllActor());

            expect(updated.parentId).toBe(target.id);
        });

        it('should refuse detaching a child from a built-in parent without authority over it', async () => {
            const parent = seedParent('builtin-source-unauthorized', { builtIn: true });
            const entity = seedParent('planted-unauthorized', { realmId: randomUUID(), parentId: parent.id });

            await expect(service.update(entity.id, { parentId: null }, createRealmDenyingActor(null)))
                .rejects.toThrow(PermissionError);
            expect((await repository.findOneById(entity.id))?.parentId).toBe(parent.id);
        });

        it('should refuse deleting a child of a parent the actor cannot update', async () => {
            const realmId = randomUUID();
            const foreignRealmId = randomUUID();
            const parent = seedParent('delete-foreign-parent', { realmId: foreignRealmId });
            const entity = seedParent('delete-attached', { realmId, parentId: parent.id });

            await expect(service.delete(entity.id, createRealmDenyingActor(foreignRealmId)))
                .rejects.toThrow(PermissionError);
            expect(await repository.findOneById(entity.id)).not.toBeNull();
        });

        it('should evaluate the update of the parent in the parent\'s realm on delete', async () => {
            const realmId = randomUUID();
            const parentRealmId = randomUUID();
            const parent = seedParent('delete-parent', { realmId: parentRealmId });
            const entity = seedParent('delete-child', { realmId, parentId: parent.id });
            const actor = createAllowAllActor();

            await service.delete(entity.id, actor);

            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PERMISSION_UPDATE))
                .toEqual([parentRealmId]);
            expect(await repository.findOneById(entity.id)).toBeNull();
        });

        it('should delete a child of a built-in parent with authority over the parent', async () => {
            const parent = seedParent('delete-builtin-parent', { builtIn: true });
            const entity = seedParent('delete-planted', { realmId: randomUUID(), parentId: parent.id });

            await service.delete(entity.id, createAllowAllActor());

            expect(await repository.findOneById(entity.id)).toBeNull();
        });
    });

    describe('delete of a composite with descendants', () => {
        function seedNode(name: string, extra: Partial<Policy> = {}): Policy {
            return repository.seed({
                id: randomUUID(),
                name,
                type: BuiltInPolicyType.COMPOSITE,
                builtIn: false,
                invert: false,
                realmId: null,
                ...extra,
            } as Policy);
        }

        function createRealmBoundActor(realmId: string) {
            const permissionEvaluator = new FakePermissionEvaluator();

            permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluate') {
                    return;
                }

                if (call.ctx.data?.get(BuiltInPolicyType.REALM_MATCH) !== realmId) {
                    throw PermissionError.denied('test');
                }
            });

            return { permissionEvaluator };
        }

        it('should refuse a descendant in a foreign realm', async () => {
            const realmId = randomUUID();
            const root = seedNode('subtree-root', { realmId });
            const child = seedNode('subtree-child', { realmId, parentId: root.id });
            const foreign = seedNode('subtree-foreign', { realmId: randomUUID(), parentId: child.id });

            await expect(service.delete(root.id, createRealmBoundActor(realmId)))
                .rejects.toThrow(PermissionError);

            expect(await repository.findOneById(root.id)).not.toBeNull();
            expect(await repository.findOneById(child.id)).not.toBeNull();
            expect(await repository.findOneById(foreign.id)).not.toBeNull();
        });

        it('should refuse a global descendant at own reach', async () => {
            const realmId = randomUUID();
            const root = seedNode('global-root', { realmId });
            const global = seedNode('global-child', { realmId: null, parentId: root.id });

            await expect(service.delete(root.id, createRealmBoundActor(realmId)))
                .rejects.toThrow(PermissionError);

            expect(await repository.findOneById(root.id)).not.toBeNull();
            expect(await repository.findOneById(global.id)).not.toBeNull();
        });

        it('should delete an own-realm subtree, evaluating every node in its realm', async () => {
            const realmId = randomUUID();
            const root = seedNode('own-root', { realmId });
            const child = seedNode('own-child', { realmId, parentId: root.id });
            const grandchild = seedNode('own-grandchild', { realmId, parentId: child.id });
            const actor = createRealmBoundActor(realmId);

            await service.delete(root.id, actor);

            const deletes = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.PERMISSION_DELETE)
                .map((call) => (call.data!.get(BuiltInPolicyType.ATTRIBUTES) as Policy).id);

            expect(deletes).toEqual(expect.arrayContaining([root.id, child.id, grandchild.id]));
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PERMISSION_DELETE))
                .toEqual([realmId, realmId, realmId]);
            expect(await repository.findOneById(root.id)).toBeNull();
            expect(await repository.findOneById(grandchild.id)).toBeNull();
        });

        it('should refuse while a node of the subtree is in use, keeping every node', async () => {
            const root = seedNode('used-root');
            const child = seedNode('used-child', { parentId: root.id });

            repository.uses.set(child.id, 2);

            await expect(service.delete(root.id, createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });

            expect(await repository.findOneById(root.id)).not.toBeNull();
            expect(await repository.findOneById(child.id)).not.toBeNull();

            repository.uses.delete(child.id);

            await service.delete(root.id, createAllowAllActor());

            expect(await repository.findOneById(child.id)).toBeNull();
        });

        describe('a child attached between the check and the delete', () => {
            const attachOnce = (child: () => Policy) => {
                let done = false;

                repository.beforeTransaction = () => {
                    if (done) {
                        return;
                    }

                    done = true;
                    child();
                };
            };

            it('should refuse the delete when the attached child is out of reach', async () => {
                const realmId = randomUUID();
                const root = seedNode('race-root', { realmId });

                let foreign: Policy | undefined;

                attachOnce(() => {
                    foreign = seedNode('race-foreign', { realmId: randomUUID(), parentId: root.id });

                    return foreign;
                });

                await expect(service.delete(root.id, createRealmBoundActor(realmId)))
                    .rejects.toThrow(PermissionError);

                expect(await repository.findOneById(root.id)).not.toBeNull();
                expect(await repository.findOneById(foreign!.id)).not.toBeNull();
            });

            it('should authorize the attached child and delete it with the subtree', async () => {
                const realmId = randomUUID();
                const root = seedNode('race-own-root', { realmId });

                let attached: Policy | undefined;

                attachOnce(() => {
                    attached = seedNode('race-own-child', { realmId, parentId: root.id });

                    return attached;
                });

                const actor = createRealmBoundActor(realmId);

                await service.delete(root.id, actor);

                const deletes = actor.permissionEvaluator.evaluateCalls
                    .filter((call) => call.name === PermissionName.PERMISSION_DELETE)
                    .map((call) => (call.data!.get(BuiltInPolicyType.ATTRIBUTES) as Policy).id);

                expect(deletes).toContain(attached!.id);
                expect(repository.transactionCalls).toBe(2);
                expect(await repository.findOneById(root.id)).toBeNull();
                expect(await repository.findOneById(attached!.id)).toBeNull();
            });

            it('should answer a conflict when the subtree never stabilizes', async () => {
                const realmId = randomUUID();
                const root = seedNode('race-busy-root', { realmId });

                let counter = 0;

                repository.beforeTransaction = () => {
                    counter += 1;
                    seedNode(`race-busy-child-${counter}`, { realmId, parentId: root.id });
                };

                await expect(service.delete(root.id, createRealmBoundActor(realmId)))
                    .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });

                expect(repository.transactionCalls).toBe(3);
                expect(await repository.findOneById(root.id)).not.toBeNull();
            });
        });

        it('should refuse a built-in descendant', async () => {
            const root = seedNode('builtin-root');
            const builtIn = seedNode('builtin-child', { builtIn: true, parentId: root.id });

            await expect(service.delete(root.id, createAllowAllActor()))
                .rejects.toThrow(ValidationError);

            expect(await repository.findOneById(root.id)).not.toBeNull();
            expect(await repository.findOneById(builtIn.id)).not.toBeNull();
        });
    });

    describe('expanded read', () => {
        function seedNode(name: string, extra: Partial<Policy> = {}): Policy {
            return repository.seed({
                id: randomUUID(),
                name,
                type: BuiltInPolicyType.COMPOSITE,
                builtIn: false,
                invert: false,
                realmId: null,
                ...extra,
            } as Policy);
        }

        function createRealmBoundActor(realmId: string) {
            const permissionEvaluator = new FakePermissionEvaluator();

            permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluateOneOf') {
                    return;
                }

                if (call.ctx.data?.get(BuiltInPolicyType.REALM_MATCH) !== realmId) {
                    throw PermissionError.denied('test');
                }
            });

            return { permissionEvaluator };
        }

        it('should refuse a tree holding a descendant out of reach', async () => {
            const realmId = randomUUID();
            const root = seedNode('expanded-root', { realmId });
            const child = seedNode('expanded-child', { realmId, parentId: root.id });

            seedNode('expanded-foreign', { realmId: randomUUID(), parentId: child.id });

            const actor = createRealmBoundActor(realmId);

            await expect(service.getOne(root.id, actor)).resolves.toMatchObject({ id: root.id });
            await expect(service.getOne(root.id, actor, { expanded: true }))
                .rejects.toThrow(PermissionError);
        });

        it('should read the tree by the id of a record whose id is withheld, then leave the id out', async () => {
            const root = seedNode('withheld-root');
            const child = seedNode('withheld-child', { parentId: root.id });

            const permissionEvaluator = new FakePermissionEvaluator();

            // an attribute names policy that withholds `id`
            permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluateOneOf') {
                    return;
                }

                const data = call.ctx.data!;
                const judged = data.has(BuiltInPolicyType.ATTRIBUTE_NAMES) ?
                    data.get<string[]>(BuiltInPolicyType.ATTRIBUTE_NAMES) :
                    undefined;
                const names = judged ?? Object.keys(data.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES));

                if (names.includes('id')) {
                    throw PermissionError.denied('test');
                }
            });

            const tree = await service.getOne(root.id, { permissionEvaluator }, { expanded: true });

            expect(tree).not.toHaveProperty('id');
            expect(tree.name).toEqual(root.name);
            expect(tree.children).toHaveLength(1);
            expect(tree.children![0]).not.toHaveProperty('id');
            expect(tree.children![0]!.name).toEqual(child.name);
        });

        it('should answer a tree whose every node is in reach', async () => {
            const realmId = randomUUID();
            const root = seedNode('reach-root', { realmId });
            const child = seedNode('reach-child', { realmId, parentId: root.id });
            const grandchild = seedNode('reach-grandchild', { realmId, parentId: child.id });

            const tree = await service.getOne(root.id, createRealmBoundActor(realmId), { expanded: true });

            expect(tree.children).toEqual([expect.objectContaining({
                id: child.id,
                children: [expect.objectContaining({ id: grandchild.id })],
            })]);
        });
    });

    describe('realm defaulting', () => {
        it('should create a global row when realmId is absent', async () => {
            const result = await service.create({
                name: 'policy-no-realm',
                type: BuiltInPolicyType.COMPOSITE,
            }, createNonMasterRealmActor(randomUUID()));

            expect(result.realmId).toBeNull();
        });

        it('should treat realmId: null like an absent realmId', async () => {
            const actor = createMasterRealmActor();

            const absent = await service.create({ name: 'policy-absent', type: BuiltInPolicyType.COMPOSITE }, actor);
            const explicit = await service.create({
                name: 'policy-explicit',
                type: BuiltInPolicyType.COMPOSITE,
                realmId: null,
            }, actor);

            expect(absent.realmId).toBeNull();
            expect(explicit.realmId).toBeNull();
        });

        it('should evaluate the create gate against the global realm when realmId is absent', async () => {
            const actor = createMasterRealmActor();

            await service.create({ name: 'policy-gated', type: BuiltInPolicyType.COMPOSITE }, actor);

            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PERMISSION_CREATE).at(-1)).toBeNull();
        });
    });

    describe('stored options (#3669)', () => {
        it('should store no unlisted key for an identity policy', async () => {
            const entity = await service.create({
                name: 'identity-options',
                type: BuiltInPolicyType.IDENTITY,
                types: ['user'],
                foo: 'bar',
                builtIn: true,
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.types).toEqual(['user']);
            expect(stored.foo).toBeUndefined();
            expect(stored.builtIn).toBeFalsy();
        });

        it('should store no unlisted key for a composite policy', async () => {
            const entity = await service.create({
                name: 'composite-options',
                type: BuiltInPolicyType.COMPOSITE,
                decisionStrategy: 'affirmative',
                foo: 'bar',
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.decisionStrategy).toEqual('affirmative');
            expect(stored.foo).toBeUndefined();
        });

        it('should validate each child of a composite by its own type', async () => {
            const entity = await service.create({
                name: 'composite-children',
                type: BuiltInPolicyType.COMPOSITE,
                children: [
                    {
                        name: 'composite-child',
                        type: BuiltInPolicyType.IDENTITY,
                        types: ['user'],
                        foo: 'bar',
                    },
                ],
            }, createAllowAllActor()) as Record<string, any>;

            expect(entity.children[0].types).toEqual(['user']);
            expect(entity.children[0].foo).toBeUndefined();
        });

        it('should validate the children of a composite on update by its stored type', async () => {
            const entity = await service.create({
                name: 'composite-update',
                type: BuiltInPolicyType.COMPOSITE,
            }, createAllowAllActor());

            await expect(service.update(entity.id, {
                children: [{
                    name: 'custom-update-child',
                    type: 'custom',
                    foo: 'bar',
                }],
            }, createAllowAllActor())).rejects.toThrow(ValidationError);
        });

        it('should refuse an option on a composite child without a validator', async () => {
            await expect(service.create({
                name: 'composite-custom-child',
                type: BuiltInPolicyType.COMPOSITE,
                children: [{
                    name: 'custom-child',
                    type: 'custom',
                    foo: 'bar',
                }],
            }, createAllowAllActor())).rejects.toThrow(ValidationError);
        });

        it('should create a custom type without options', async () => {
            const entity = await service.create({
                name: 'custom-plain',
                type: 'custom',
                displayName: 'Custom',
                invert: false,
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.type).toEqual('custom');
            expect(stored.displayName).toEqual('Custom');
        });

        it('should keep the stored options of a type without a validator on update', async () => {
            const row : Partial<Policy> & { range: string } = {
                id: randomUUID(),
                name: 'custom-provisioned',
                type: 'custom',
                builtIn: false,
                invert: false,
                realmId: null,
                range: '10.0.0.0/8',
            };
            const entity = repository.seed(row as Policy);

            await service.update(entity.id, { displayName: 'Custom' }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.displayName).toEqual('Custom');
            expect(stored.range).toEqual('10.0.0.0/8');
        });

        it('should refuse an option for a type without a validator', async () => {
            await expect(service.create({
                name: 'custom-options',
                type: 'custom',
                foo: 'bar',
            }, createAllowAllActor())).rejects.toThrow(ValidationError);

            expect(await repository.findOneBy({ name: 'custom-options' })).toBeNull();
        });

        it('should store the options a registered custom validator declares', async () => {
            class CustomPolicyValidator extends Container<Record<string, any>> {
                override initialize() {
                    super.initialize();

                    this.mount('range', createValidator(z.string()));
                }
            }

            service = new PolicyService({
                repository,
                realmRepository: new FakeRealmRepository(),
                clientRepository: new FakeClientRepository(),
                policyTypes: new PolicyTypeRegistry([
                    definePolicy({
                        type: 'custom',
                        validator: new CustomPolicyValidator(),
                        evaluator: { evaluate: async () => ({ success: true }) },
                    }),
                ]),
            });

            const entity = await service.create({
                name: 'custom-registered',
                type: 'custom',
                range: '10.0.0.0/8',
                foo: 'bar',
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.range).toEqual('10.0.0.0/8');
            expect(stored.foo).toBeUndefined();
        });

        it('should store no option the request omits', async () => {
            const entity = await service.create({
                name: 'omitted-options',
                type: BuiltInPolicyType.DATE,
                start: '2020-01-01',
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.start).toEqual('2020-01-01');
            expect(Object.keys(stored)).not.toContain('end');
        });

        it('should read an update by the stored type', async () => {
            const entity = await service.create({
                name: 'realm-match-options',
                type: BuiltInPolicyType.REALM_MATCH,
                realmId: null,
            }, createAllowAllActor());

            await service.update(entity.id, {
                attributeName: 'realmId',
                foo: 'bar',
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.attributeName).toEqual('realmId');
            expect(stored.foo).toBeUndefined();
        });
    });

    describe('attributes policy resource', () => {
        it('should store a query reading fields of its resource, custom attributes included', async () => {
            const entity = await service.create({
                name: 'resource-user',
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'user',
                query: {
                    $or: [{ name: 'admin' }, {
                        'attributes.team': 'ops',
                        'attributes.app.theme': 'dark',
                        active: true,
                    }],
                },
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.resource).toEqual('user');
        });

        it('should refuse a query reading a key its resource does not have', async () => {
            await expect(service.create({
                name: 'resource-typo',
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'user',
                query: {
                    nmae: 'admin',
                    $not: { realmIdd: null },
                    'attributes.__proto__': 'x',
                },
            }, createAllowAllActor())).rejects.toThrow('nmae, realmIdd, attributes.__proto__');
        });

        it('should check the dotted path a nested object reads', async () => {
            await expect(service.create({
                name: 'resource-nested',
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'user',
                query: { attributes: { team: 'ops' } },
            }, createAllowAllActor())).resolves.toBeDefined();

            await expect(service.create({
                name: 'resource-nested-typo',
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'user',
                query: { profile: { team: 'ops' } },
            }, createAllowAllActor())).rejects.toThrow('profile.team');
        });

        it('should not check the keys of a resource the server does not know', async () => {
            await expect(service.create({
                name: 'resource-custom',
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'project',
                query: { anything: 1 },
            }, createAllowAllActor())).resolves.toBeDefined();
        });

        it('should check an updated query against the stored resource', async () => {
            const entity = await service.create({
                name: 'resource-update',
                type: BuiltInPolicyType.ATTRIBUTES,
                resource: 'role',
                query: { name: 'admin' },
            }, createAllowAllActor());

            await expect(service.update(entity.id, { query: { nmae: 'admin' } }, createAllowAllActor()))
                .rejects.toThrow(ValidationError);
        });
    });

    describe('attributes policy resource field types', () => {
        const uuid = '0196a000-0000-7000-8000-000000000000';

        const create = (name: string, query: Record<string, any>, resource: string | null = 'user') => service.create({
            name,
            type: BuiltInPolicyType.ATTRIBUTES,
            ...(resource ? { resource } : {}),
            query,
        }, createAllowAllActor());

        it('should store a query whose values fit the field types', async () => {
            const entity = await create('types-fit', {
                id: uuid,
                active: true,
                realmId: { $in: [uuid, null] },
                createdAt: { $gt: '2026-01-01T00:00:00Z' },
                name: { $startsWith: 'adm' },
            });

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.query.createdAt).toEqual({ $gt: '2026-01-01T00:00:00Z' });
        });

        it('should refuse a malformed uuid', async () => {
            const error = await create('types-uuid', { id: 'not-a-uuid' }).catch((e) => e);

            expect(error).toBeInstanceOf(ValidationError);
            expect(error.message).toContain('id (uuid)');
        });

        it('should refuse an invalid date', async () => {
            const error = await create('types-date', { createdAt: { $lt: 'tomorrow' } }).catch((e) => e);

            expect(error).toBeInstanceOf(ValidationError);
            expect(error.message).toContain('createdAt (date)');
        });

        it('should refuse a string for a boolean', async () => {
            const error = await create('types-boolean', { active: 'yes' }).catch((e) => e);

            expect(error).toBeInstanceOf(ValidationError);
            expect(error.message).toContain('active (boolean)');
        });

        it('should refuse a value an evaluation would not compare as its type', async () => {
            await expect(create('types-boolean-text', { active: 'true' })).rejects.toThrow('active (boolean)');
            await expect(create('types-uuid-case', { id: uuid.toUpperCase() })).rejects.toThrow('id (uuid)');
            await expect(create('types-string-number', { name: { $in: ['admin', 5] } })).rejects.toThrow('name (string)');
        });

        it('should refuse an operator the field type does not support', async () => {
            const error = await create('types-operator', { active: { $startsWith: 't' } }).catch((e) => e);

            expect(error).toBeInstanceOf(ValidationError);
            expect(error.message).toContain('active');
        });

        it('should check the values of nested groups and lists', async () => {
            await expect(create('types-nested', { $or: [{ name: 'admin' }, { $and: [{ realmId: { $in: [uuid, 'master'] } }] }] }))
                .rejects.toThrow('realmId (uuid)');

            await expect(create('types-negated', { active: { $not: { $eq: 'no' } } }))
                .rejects.toThrow('active (boolean)');
        });

        it('should not check the values of custom attributes', async () => {
            await expect(create('types-custom', {
                'attributes.active': 'yes',
                attributes: { id: 'not-a-uuid' },
            })).resolves.toBeDefined();
        });

        it('should not check a policy without a resource, or with one the server does not know', async () => {
            await expect(create('types-no-resource', { id: 'not-a-uuid', active: 'yes' }, null))
                .resolves.toBeDefined();

            await expect(create('types-unknown-resource', { id: 'not-a-uuid', active: 'yes' }, 'project'))
                .resolves.toBeDefined();
        });

        it('should check an updated query against the stored resource', async () => {
            const entity = await create('types-update', { active: true });

            await expect(service.update(entity.id, { query: { active: 'yes' } }, createAllowAllActor()))
                .rejects.toThrow(ValidationError);

            await expect(service.update(entity.id, { query: { active: false } }, createAllowAllActor()))
                .resolves.toBeDefined();
        });

        it('should check a stored query against an updated resource', async () => {
            const entity = await create('types-update-resource', { id: 'not-a-uuid' }, 'project');

            await expect(service.update(entity.id, { resource: 'user' }, createAllowAllActor()))
                .rejects.toThrow('id (uuid)');
        });
    });

    describe('attribute names policy resource', () => {
        it('should store names of its resource, custom attributes included', async () => {
            const entity = await service.create({
                name: 'names-resource-user',
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                resource: 'user',
                names: ['name', 'attributes.team'],
            }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.resource).toEqual('user');
        });

        it('should refuse a name its resource does not have', async () => {
            await expect(service.create({
                name: 'names-resource-typo',
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                resource: 'user',
                names: ['name', 'nmae'],
            }, createAllowAllActor())).rejects.toThrow('nmae');
        });

        it('should not check the names of a resource the server does not know', async () => {
            await expect(service.create({
                name: 'names-resource-custom',
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                resource: 'project',
                names: ['anything'],
            }, createAllowAllActor())).resolves.toBeDefined();
        });

        it('should check updated names against the stored resource', async () => {
            const entity = await service.create({
                name: 'names-resource-update',
                type: BuiltInPolicyType.ATTRIBUTE_NAMES,
                resource: 'role',
                names: ['name'],
            }, createAllowAllActor());

            await expect(service.update(entity.id, { names: ['nmae'] }, createAllowAllActor()))
                .rejects.toThrow(ValidationError);
        });
    });

    // the update is authorized against the row it stores: an undeclared
    // stored option the save drops is not part of the updated row
    describe('update authorized against the cleaned row', () => {
        function seedWithLegacyOption(): Policy {
            const row : Partial<Policy> & { types: string[], legacy: string } = {
                id: randomUUID(),
                name: 'identity-legacy',
                type: BuiltInPolicyType.IDENTITY,
                builtIn: false,
                invert: false,
                realmId: null,
                types: ['user'],
                legacy: 'x',
            };

            return repository.seed(row as Policy);
        }

        it('should refuse an update a grant restricted to an undeclared option no longer reaches', async () => {
            const entity = seedWithLegacyOption();
            const permissionEvaluator = new FakePermissionEvaluator();

            permissionEvaluator.setBehavior((call) => {
                if (call.method !== 'evaluate' || call.ctx.name !== PermissionName.PERMISSION_UPDATE) {
                    return;
                }

                const attributes = call.ctx.data?.get(BuiltInPolicyType.ATTRIBUTES) as Record<string, any>;

                if (attributes?.legacy !== 'x') {
                    throw PermissionError.denied('legacy');
                }
            });

            await expect(service.update(entity.id, { displayName: 'Renamed' }, { permissionEvaluator }))
                .rejects.toThrow(PermissionError);

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.legacy).toEqual('x');
        });

        it('should drop an undeclared option and keep a declared one on an unrestricted update', async () => {
            const entity = seedWithLegacyOption();

            await service.update(entity.id, { displayName: 'Renamed' }, createAllowAllActor());

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.legacy).toBeUndefined();
            expect(stored.types).toEqual(['user']);
            expect(stored.displayName).toEqual('Renamed');
        });
    });

    describe('update serialized against concurrent writes (#4047)', () => {
        function seedIdentity(types: string[]): Policy {
            const row : Partial<Policy> & { types: string[] } = {
                id: randomUUID(),
                name: 'identity-race',
                type: BuiltInPolicyType.IDENTITY,
                builtIn: false,
                invert: false,
                realmId: null,
                types,
            };

            return repository.seed(row as Policy);
        }

        it('should run an update\'s write through repository.transaction', async () => {
            const entity = seedIdentity(['client']);

            await service.update(entity.id, { displayName: 'Renamed' }, createAllowAllActor());

            expect(repository.transactionCalls).toBe(1);
        });

        it('should run a create\'s write outside repository.transaction', async () => {
            await service.create({ name: 'fresh', type: BuiltInPolicyType.COMPOSITE }, createAllowAllActor());

            expect(repository.transactionCalls).toBe(0);
        });

        it('should authorize again when the stored options changed after authorization', async () => {
            const entity = seedIdentity(['client']);

            let done = false;

            repository.beforeTransaction = async () => {
                if (done) {
                    return;
                }

                done = true;

                const current = await repository.findOneById(entity.id);
                const next : Partial<Policy> & { types: string[] } = { ...current, types: ['user'] };

                // a concurrent options-only write, committed as a new row object
                await repository.save(next as Policy);
            };

            const actor = createAllowAllActor();

            await service.update(entity.id, { displayName: 'Renamed' }, actor);

            // authorized again against the concurrent option value
            const sawConcurrent = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.PERMISSION_UPDATE)
                .some((call) => {
                    const attributes = call.data!.get(BuiltInPolicyType.ATTRIBUTES) as Record<string, any>;

                    return Array.isArray(attributes?.types) && attributes.types.includes('user');
                });

            expect(sawConcurrent).toBe(true);

            const stored = await repository.findOneById(entity.id) as Record<string, any>;

            expect(stored.types).toEqual(['user']);
            expect(stored.displayName).toEqual('Renamed');
        });
    });

    describe('save by name scoped to a realm', () => {
        async function seedPair() {
            const master = await realmRepository.resolve(undefined, true);
            const seedEntity = (name: string, realmId: string | null) => repository.seed({
                id: randomUUID(),
                name,
                type: BuiltInPolicyType.COMPOSITE,
                builtIn: false,
                invert: false,
                realmId,
            } as Policy);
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

    describe('client ownership', () => {
        const clientId = randomUUID();
        const otherClientId = randomUUID();
        const clientRealmId = randomUUID();

        beforeEach(() => {
            repository.onValidateRelations((input) => {
                if (input.clientId === clientId || input.clientId === otherClientId) {
                    input.client = { id: input.clientId, realmId: clientRealmId } as Policy['client'];
                }
            });
        });

        function seedOwned(name: string, owner: string | null, extra: Partial<Policy> = {}): Policy {
            return repository.seed({
                id: randomUUID(),
                name,
                type: BuiltInPolicyType.COMPOSITE,
                builtIn: false,
                invert: false,
                realmId: owner ? clientRealmId : null,
                clientId: owner,
                ...extra,
            } as Policy);
        }

        it('passes the owning client to the create gate', async () => {
            const actor = createAllowAllActor();

            await service.create({
                name: 'owned-gate',
                type: BuiltInPolicyType.COMPOSITE,
                clientId,
            }, actor);

            const call = actor.permissionEvaluator.evaluateCalls
                .find((item) => item.name === PermissionName.PERMISSION_CREATE);

            expect(call!.data!.get(BuiltInPolicyType.CLIENT_MATCH)).toEqual(clientId);
        });

        it('refuses a client-owned child under a clientless parent', async () => {
            const parent = seedOwned('global-parent', null);

            await expect(service.create({
                name: 'owned-child',
                type: BuiltInPolicyType.COMPOSITE,
                clientId,
                parentId: parent.id,
            }, createAllowAllActor())).rejects.toThrow(ValidationError);
            expect(await repository.findOneBy({ name: 'owned-child' })).toBeNull();
        });

        it('refuses a clientless child under a client-owned parent', async () => {
            const parent = seedOwned('owned-parent', clientId);

            await expect(service.create({
                name: 'global-child',
                type: BuiltInPolicyType.COMPOSITE,
                parentId: parent.id,
            }, createAllowAllActor())).rejects.toThrow(ValidationError);
            expect(await repository.findOneBy({ name: 'global-child' })).toBeNull();
        });

        it('refuses moving a policy under another client\'s composite on update', async () => {
            const own = seedOwned('own-policy', clientId);
            const foreign = seedOwned('foreign-composite', otherClientId);

            await expect(service.update(own.id, { parentId: foreign.id }, createAllowAllActor()))
                .rejects.toThrow(ValidationError);
            expect(own.parentId ?? null).toBeNull();
        });

        it('stamps the owner onto inline children', async () => {
            const result = await service.create({
                name: 'owned-tree',
                type: BuiltInPolicyType.COMPOSITE,
                clientId,
                children: [
                    { name: 'tree-a', type: BuiltInPolicyType.COMPOSITE },
                    {
                        name: 'tree-b',
                        type: BuiltInPolicyType.COMPOSITE,
                        clientId: otherClientId,
                    },
                ],
            }, createAllowAllActor());

            expect(result.children).toHaveLength(2);
            expect(result.children!.map((child) => child.clientId)).toEqual([clientId, clientId]);
            expect(result.children!.map((child) => child.realmId)).toEqual([clientRealmId, clientRealmId]);
        });

        it('keeps clientId immutable on update', async () => {
            const own = seedOwned('immutable-owner', clientId);

            const updated = await service.update(own.id, { clientId: otherClientId, description: 'x' }, createAllowAllActor());

            expect(updated.clientId).toEqual(clientId);
        });

        it('passes the owner to the delete gates of the root and its descendants', async () => {
            const root = seedOwned('delete-root', clientId);
            const child = seedOwned('delete-child', clientId, { parentId: root.id });
            const actor = createAllowAllActor();

            await service.delete(root.id, actor);

            const owners = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.PERMISSION_DELETE)
                .map((call) => call.data!.get(BuiltInPolicyType.CLIENT_MATCH));

            expect(child.clientId).toEqual(clientId);
            expect(owners).toEqual([clientId, clientId]);
        });
    });
    describe('getTypes', () => {
        it('should describe every built-in type and a registered one', async () => {
            const custom = new PolicyService({
                repository,
                realmRepository,
                clientRepository: new FakeClientRepository(),
                policyTypes: new PolicyTypeRegistry([
                    definePolicy({
                        type: 'ipRange',
                        validator: defineSchema().mount('cidrs', createValidator(z.array(z.string()))).build(),
                        evaluator: { evaluate: async () => ({ success: true }) },
                    }),
                ]),
            });

            const types = await custom.getTypes(createAllowAllActor());

            expect(types.filter((type) => type.builtIn).map((type) => type.type).sort())
                .toEqual(Object.values(BuiltInPolicyType).sort());
            expect(types.find((type) => type.type === 'ipRange')).toEqual({
                type: 'ipRange',
                builtIn: false,
                options: {
                    type: 'object',
                    properties: { cidrs: { type: 'array', items: { type: 'string' } } },
                    required: ['cidrs'],
                },
                data: {},
            });
        });

        it('should be gated like the policy reads and the create form', async () => {
            await expect(service.getTypes(createDenyAllActor())).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });

            const evaluator = new FakePermissionEvaluator();
            const actor = { ...createAllowAllActor(), permissionEvaluator: evaluator };

            await service.getTypes(actor);

            expect(evaluator.preEvaluateOneOfCalls[0]).toEqual({
                name: [
                    PermissionName.PERMISSION_READ,
                    PermissionName.PERMISSION_UPDATE,
                    PermissionName.PERMISSION_DELETE,
                    PermissionName.PERMISSION_CREATE,
                ],
            });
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
                    input.client = { id: clientId, realmId } as Policy['client'];
                }
            });
        });

        const seedFolder = (folderRealmId: string | null) => pathRepository.seed(createFakePath({
            realmId: folderRealmId,
            path: 'forum',
        })).id;

        const seedTimePolicy = (rowRealmId: string | null) => repository.seed({
            id: randomUUID(),
            ...createFakeTimePolicy(),
            builtIn: false,
            realmId: rowRealmId,
        } as Partial<Policy>);

        it.each([
            ['a folder of its own realm', realmId, realmId],
            ['a folder whose realm id is spelled in another case', realmId, realmId.toUpperCase()],
            ['a global folder', realmId, null],
            ['a global folder when the row is global', null, null],
        ])('should file the row under %s', async (_name, rowRealmId, folderRealmId) => {
            const pathId = seedFolder(folderRealmId);

            const created = await service.create({
                ...createFakeTimePolicy(),
                realmId: rowRealmId,
                pathId,
            }, createAllowAllActor());

            expect(created.pathId).toBe(pathId);

            const entity = seedTimePolicy(rowRealmId);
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
                ...createFakeTimePolicy(),
                realmId: rowRealmId,
                pathId,
            }, createAllowAllActor())).rejects.toThrow('The path belongs to another realm.');

            const entity = seedTimePolicy(rowRealmId);

            await expect(service.update(entity.id, { pathId }, createAllowAllActor()))
                .rejects.toThrow('The path belongs to another realm.');
            expect((await repository.findOneById(entity.id))!.pathId).toBeUndefined();
        });

        it('should check a client-owned row without a realm against the realm of its client', async () => {
            const pathId = seedFolder(realmId);
            const created = await service.create({
                ...createFakeTimePolicy(),
                clientId,
                pathId,
            }, createAllowAllActor());

            expect(created.realmId).toBe(realmId);
            expect(created.pathId).toBe(pathId);

            await expect(service.create({
                ...createFakeTimePolicy(),
                clientId,
                pathId: seedFolder(randomUUID()),
            }, createAllowAllActor())).rejects.toThrow('The path belongs to another realm.');
        });

        it('should answer the permission gate before the folder', async () => {
            const pathId = seedFolder(randomUUID());
            const rowRealmId = realmId;
            const entity = seedTimePolicy(rowRealmId);
            const actor = createAllowAllActor();

            actor.permissionEvaluator.deny('evaluate');

            await expect(service.create({
                ...createFakeTimePolicy(),
                realmId,
                pathId,
            }, actor)).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            await expect(service.update(entity.id, { pathId }, actor))
                .rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should keep the options of a policy when only the folder changes', async () => {
            const pathId = seedFolder(realmId);
            const entity = seedTimePolicy(realmId);

            const updated = await service.update(entity.id, { pathId }, createAllowAllActor());

            expect(updated).toMatchObject({
                pathId,
                start: '08:00:00',
                end: '16:00:00',
            });
        });

        it('should file a policy of a type without a validator', async () => {
            const pathId = seedFolder(null);

            const created = await service.create({
                name: 'unregistered-type',
                type: 'unregistered',
                pathId,
            }, createAllowAllActor());

            expect(created.pathId).toBe(pathId);
        });

        describe('nested children', () => {
            const tree = (child: Record<string, any>) => ({
                name: 'filed-tree',
                type: BuiltInPolicyType.COMPOSITE,
                children: [{
                    name: 'filed-branch',
                    type: BuiltInPolicyType.COMPOSITE,
                    children: [{ ...createFakeTimePolicy(), ...child }],
                }],
            });

            it('should refuse a child naming a folder of another realm', async () => {
                const input = tree({ realmId, pathId: seedFolder(randomUUID()) });

                await expect(service.create(input, createAllowAllActor()))
                    .rejects.toThrow('The path belongs to another realm.');

                const entity = seed('filed-root');

                await expect(service.update(entity.id, { children: input.children }, createAllowAllActor()))
                    .rejects.toThrow('The path belongs to another realm.');
            });

            it('should file a child nested in an update under a global folder', async () => {
                const pathId = seedFolder(null);
                const entity = seed('filed-root');

                const updated = await service.update(
                    entity.id,
                    { children: tree({ pathId }).children },
                    createAllowAllActor(),
                );

                expect(updated.children[0]!.children[0]!.pathId).toBe(pathId);
            });

            it('should check each child against its own realm', async () => {
                const pathId = seedFolder(realmId);

                const created = await service.create(tree({ realmId, pathId }), createAllowAllActor());

                expect(created.children[0]!.children[0]!.pathId).toBe(pathId);
                expect(created.pathId).toBeUndefined();
            });

            it('should check the child of a client-owned policy against the realm of the client', async () => {
                const created = await service.create({
                    ...tree({ pathId: seedFolder(realmId) }),
                    clientId,
                }, createAllowAllActor());

                expect(created.children[0]!.children[0]!.realmId).toBe(realmId);

                await expect(service.create({
                    ...tree({ pathId: seedFolder(randomUUID()) }),
                    clientId,
                }, createAllowAllActor())).rejects.toThrow('The path belongs to another realm.');
            });
        });
    });
});
