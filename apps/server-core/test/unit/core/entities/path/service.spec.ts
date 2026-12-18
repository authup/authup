/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Path } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ErrorCode } from '@authup/errors';
import {
    createAllowAllActor,
    createDenyAllActor,
    createNonMasterRealmActor,
} from '@authup/server-test-kit';
import { BuiltInPolicyType, PermissionError } from '@authup/access';
import { PathService } from '../../../../../src/core/entities/path/service.ts';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { readEvaluatedRecordRealms } from '../../helpers/index.ts';
import { createFakePath } from '../../../../utils/domains/index.ts';
import { FakePathRepository } from './fake-repository.ts';

describe('core/entities/path/service', () => {
    let repository: FakePathRepository;
    let realmRepository: FakeRealmRepository;
    let service: PathService;
    let realmId: string;

    beforeEach(() => {
        repository = new FakePathRepository();
        realmRepository = new FakeRealmRepository();
        service = new PathService({
            repository,
            realmRepository,
        });
        realmId = randomUUID();
    });

    const seedPath = (data: Partial<Path>) : Path => repository.seed(createFakePath({
        parentId: null,
        realmId,
        ...data,
    }));

    describe('getMany', () => {
        it('should return entities when actor has permission', async () => {
            seedPath({
                name: 'sales',
                path: 'sales',
            });

            const result = await service.getMany({}, createAllowAllActor());

            expect(result.data).toHaveLength(1);
        });

        it('should call preCheckOneOf with path permissions', async () => {
            const actor = createAllowAllActor();

            await service.getMany({}, actor);

            expect(actor.permissionEvaluator.preEvaluateOneOfCalls).toContainEqual({
                name: [
                    PermissionName.PATH_READ,
                    PermissionName.PATH_UPDATE,
                    PermissionName.PATH_DELETE,
                ],
            });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.getMany({}, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    describe('getOne', () => {
        it('should return entity by id', async () => {
            const entity = seedPath({
                name: 'sales',
                path: 'sales',
            });

            const result = await service.getOne(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);
        });

        it('should return entity by full path', async () => {
            const entity = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
            });

            const result = await service.getOne('sales/berlin', createAllowAllActor(), { realmKey: realmId });

            expect(result.id).toBe(entity.id);
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.getOne('nowhere', createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('key of a global and a realm folder with one path', () => {
        let globalForum: Path;
        let realmForum: Path;

        // the realm folder is seeded first, so a lookup open to every realm finds it
        beforeEach(() => {
            realmForum = seedPath({ name: 'forum', path: 'forum' });
            globalForum = seedPath({
                name: 'forum',
                path: 'forum',
                realmId: null,
            });
        });

        it('should address the global folder by path without a realm', async () => {
            const actor = createAllowAllActor();

            expect((await service.getOne('forum', actor)).id).toBe(globalForum.id);
            expect((await service.update('forum', { displayName: 'Forum' }, actor)).id).toBe(globalForum.id);
            expect((await service.delete('forum', actor)).id).toBe(globalForum.id);

            expect(await repository.findOneById(realmForum.id)).not.toBeNull();
        });

        it('should address the realm folder by path with a realm', async () => {
            const actor = createAllowAllActor();
            const options = { realmKey: realmId };

            expect((await service.getOne('forum', actor, options)).id).toBe(realmForum.id);
            expect((await service.update('forum', { displayName: 'Forum' }, actor, options)).id).toBe(realmForum.id);
            expect((await service.delete('forum', actor, options)).id).toBe(realmForum.id);

            expect(await repository.findOneById(globalForum.id)).not.toBeNull();
        });

        it('should address either folder by id', async () => {
            const actor = createAllowAllActor();

            for (const { id } of [globalForum, realmForum]) {
                expect((await service.getOne(id, actor)).id).toBe(id);
                expect((await service.update(id, { displayName: 'Forum' }, actor)).id).toBe(id);
                expect((await service.delete(id, actor)).id).toBe(id);
            }
        });

        it('should not fall back to a realm folder', async () => {
            await repository.remove(globalForum);

            await expect(
                service.getOne('forum', createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });
    });

    describe('create', () => {
        it('should create a root folder', async () => {
            const actor = createNonMasterRealmActor(realmId);

            const result = await service.create({ name: 'sales', realmId }, actor);

            expect(result.name).toBe('sales');
            expect(result.path).toBe('sales');
            expect(result.parentId).toBeNull();
            expect(result.realmId).toBe(realmId);
        });

        it.each([
            ['without a realm', {}],
            ['with a null realm', { realmId: null }],
        ])('should create a global folder %s', async (_label, input) => {
            const actor = createNonMasterRealmActor(realmId);

            const result = await service.create({ name: 'sales', ...input }, actor);

            expect(result.realmId).toBeNull();
            expect((await repository.findOneById(result.id))!.realmId).toBeNull();
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PATH_CREATE))
                .toEqual([null]);
        });

        it('should derive the path from the parent', async () => {
            const parent = seedPath({
                name: 'sales',
                path: 'sales',
            });

            const result = await service.create(
                {
                    name: 'berlin',
                    parentId: parent.id,
                    realmId,
                },
                createNonMasterRealmActor(realmId),
            );

            expect(result.path).toBe('sales/berlin');
            expect(result.parentId).toBe(parent.id);
        });

        it('should call preCheck with PATH_CREATE permission', async () => {
            const actor = createNonMasterRealmActor(realmId);

            await service.create({ name: 'sales' }, actor);

            expect(actor.permissionEvaluator.preEvaluateCalls).toContainEqual({ name: PermissionName.PATH_CREATE });
        });

        it('should throw when actor lacks permission', async () => {
            await expect(
                service.create({ name: 'sales' }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        it('should refuse a parent in another realm', async () => {
            const parent = seedPath({
                name: 'sales',
                path: 'sales',
                realmId: randomUUID(),
            });

            await expect(
                service.create(
                    {
                        name: 'berlin',
                        parentId: parent.id,
                        realmId,
                    },
                    createNonMasterRealmActor(realmId),
                ),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should accept a parent whose realm id is spelled in another case', async () => {
            const parent = seedPath({
                name: 'sales',
                path: 'sales',
                realmId: realmId.toUpperCase(),
            });

            const result = await service.create({
                name: 'berlin',
                parentId: parent.id,
                realmId,
            }, createAllowAllActor());

            expect(result.path).toBe('sales/berlin');
        });

        it('should refuse a global folder under a realm folder', async () => {
            const parent = seedPath({ name: 'sales', path: 'sales' });

            await expect(
                service.create({ name: 'berlin', parentId: parent.id }, createAllowAllActor()),
            ).rejects.toThrow('The parent path belongs to another realm.');
        });

        it('should refuse a realm folder under a global folder', async () => {
            const parent = seedPath({
                name: 'sales',
                path: 'sales',
                realmId: null,
            });

            await expect(
                service.create({
                    name: 'berlin',
                    parentId: parent.id,
                    realmId,
                }, createAllowAllActor()),
            ).rejects.toThrow('The parent path belongs to another realm.');
        });

        it('should refuse a parent that does not exist', async () => {
            await expect(
                service.create(
                    {
                        name: 'berlin',
                        parentId: randomUUID(),
                    },
                    createNonMasterRealmActor(realmId),
                ),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });
    });

    describe('update', () => {
        it('should rename a folder and rewrite its descendants', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });
            const east = seedPath({
                name: 'east',
                path: 'sales/berlin/east',
                parentId: berlin.id,
            });

            const result = await service.update(sales.id, { name: 'marketing' }, createAllowAllActor());

            expect(result.path).toBe('marketing');

            expect((await repository.findOneById(berlin.id))!.path).toBe('marketing/berlin');
            expect((await repository.findOneById(east.id))!.path).toBe('marketing/berlin/east');

            // the rows keep their identity, so every user and client filed
            // under them keeps resolving through its own `pathId`
            expect((await repository.findOneById(berlin.id))!.parentId).toBe(sales.id);
            expect((await repository.findOneById(east.id))!.parentId).toBe(berlin.id);

            expect(repository.transactionCalls).toBe(1);
        });

        it('should leave a realm folder untouched when a global folder of the same path is renamed', async () => {
            const globalForum = seedPath({
                name: 'forum',
                path: 'forum',
                realmId: null,
            });
            const globalChild = seedPath({
                name: 'a',
                path: 'forum/a',
                parentId: globalForum.id,
                realmId: null,
            });
            const realmForum = seedPath({ name: 'forum', path: 'forum' });
            const realmChild = seedPath({
                name: 'a',
                path: 'forum/a',
                parentId: realmForum.id,
            });

            await service.update(globalForum.id, { name: 'board' }, createAllowAllActor());

            expect((await repository.findOneById(globalChild.id))!.path).toBe('board/a');
            expect((await repository.findOneById(realmChild.id))!.path).toBe('forum/a');
        });

        it('should read the row, its parent and its descendants through the locked repository', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });

            seedPath({
                name: 'east',
                path: 'sales/berlin/east',
                parentId: berlin.id,
            });

            await service.update(berlin.id, { name: 'bremen' }, createAllowAllActor());

            // the instance the callback received is the locking one, and every
            // read the rewrite depends on ran on it: the row itself, the
            // resolved parent and the descendant set (issue I1). A rename of an
            // ANCESTOR is the race the transaction's own re-read cannot see.
            const locked = repository.transactionRepository;

            expect(locked).toBeDefined();
            expect(locked!.lockRows).toBe(true);
            expect(locked!.reads).toContain('findOneBy');
            expect(locked!.reads).toContain('findOneById');
            expect(locked!.reads).toContain('findDescendants');
            expect(repository.reads).not.toContain('findDescendants');
        });

        it('should leave the path and the descendants untouched when only the display name changes', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });

            const result = await service.update(sales.id, { displayName: 'Sales' }, createAllowAllActor());

            expect(result.displayName).toBe('Sales');
            expect(result.path).toBe('sales');
            expect(result.parentId).toBeNull();
            expect((await repository.findOneById(berlin.id))!.path).toBe('sales/berlin');
            expect(repository.transactionCalls).toBe(1);
        });

        it('should rewrite the descendants from the row as it reads inside the transaction', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });

            // a concurrent rename of the same folder commits between the read
            // and the transaction: the service holds a stale snapshot while
            // the store already reads `marketing`
            const stale : Path = { ...sales };

            sales.name = 'marketing';
            sales.path = 'marketing';
            berlin.path = 'marketing/berlin';

            vi.spyOn(repository, 'findOneBy').mockResolvedValueOnce(stale);

            const result = await service.update(sales.id, { name: 'sales-eu' }, createAllowAllActor());

            expect(result.path).toBe('sales-eu');
            expect((await repository.findOneById(sales.id))!.path).toBe('sales-eu');
            expect((await repository.findOneById(berlin.id))!.path).toBe('sales-eu/berlin');
        });

        it('should keep the parent when only the name changes', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });

            const result = await service.update(berlin.id, { name: 'bremen' }, createAllowAllActor());

            expect(result.parentId).toBe(sales.id);
            expect(result.path).toBe('sales/bremen');
        });

        it('should move a folder under another parent', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const marketing = seedPath({
                name: 'marketing',
                path: 'marketing',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });
            const east = seedPath({
                name: 'east',
                path: 'sales/berlin/east',
                parentId: berlin.id,
            });

            const result = await service.update(
                berlin.id,
                { parentId: marketing.id },
                createAllowAllActor(),
            );

            expect(result.path).toBe('marketing/berlin');
            expect(result.parentId).toBe(marketing.id);
            expect((await repository.findOneById(east.id))!.path).toBe('marketing/berlin/east');
        });

        it('should move a folder to the root', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });

            const result = await service.update(berlin.id, { parentId: null }, createAllowAllActor());

            expect(result.path).toBe('berlin');
            expect(result.parentId).toBeNull();
        });

        it('should refuse moving a folder under itself', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });

            await expect(
                service.update(sales.id, { parentId: sales.id }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should refuse moving a folder under its own descendant', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });
            const berlin = seedPath({
                name: 'berlin',
                path: 'sales/berlin',
                parentId: sales.id,
            });

            await expect(
                service.update(sales.id, { parentId: berlin.id }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should refuse a parent in another realm', async () => {
            const berlin = seedPath({
                name: 'berlin',
                path: 'berlin',
            });
            const foreign = seedPath({
                name: 'sales',
                path: 'sales',
                realmId: randomUUID(),
            });

            await expect(
                service.update(berlin.id, { parentId: foreign.id }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.update(randomUUID(), { name: 'sales' }, createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw when actor lacks permission', async () => {
            const sales = seedPath({
                name: 'sales',
                path: 'sales',
            });

            await expect(
                service.update(sales.id, { name: 'marketing' }, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });

    const createRestrictedActor = (name: string, reachable: (attributes: Record<string, any>) => boolean) => {
        const actor = createAllowAllActor();

        actor.permissionEvaluator.setBehavior(({ method, ctx }) => {
            if (method !== 'evaluate' || ctx.name !== name) {
                return;
            }

            const attributes = ctx.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES);

            if (!reachable(attributes)) {
                throw PermissionError.denied(name);
            }
        });

        return actor;
    };

    describe('update with a restricted grant (#3654)', () => {
        const reachable = (attributes: Record<string, any>) => typeof attributes.path === 'string' &&
            (attributes.path === 'analyses' || attributes.path.startsWith('analyses/'));

        it('should evaluate the stored and the updated row in the folder\'s realm', async () => {
            const a = seedPath({ name: 'a', path: 'a' });
            const actor = createAllowAllActor();

            await service.update(a.id, { name: 'b' }, actor);
            expect(readEvaluatedRecordRealms(actor.permissionEvaluator, PermissionName.PATH_UPDATE))
                .toEqual([realmId, realmId]);
        });

        it('should refuse moving an unreachable folder into reach', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });
            const other = seedPath({ name: 'other', path: 'other' });

            await expect(service.update(
                other.id,
                { parentId: analyses.id },
                createRestrictedActor(PermissionName.PATH_UPDATE, reachable),
            )).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            expect((await repository.findOneById(other.id))!.path).toBe('other');
        });

        it('should allow updating a folder that stays in reach', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });
            const a = seedPath({
                name: 'a',
                path: 'analyses/a',
                parentId: analyses.id,
            });

            const result = await service.update(
                a.id,
                { name: 'b' },
                createRestrictedActor(PermissionName.PATH_UPDATE, reachable),
            );

            expect(result.path).toBe('analyses/b');
        });

        it('should refuse moving a reachable folder out of reach', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });
            const a = seedPath({
                name: 'a',
                path: 'analyses/a',
                parentId: analyses.id,
            });

            await expect(service.update(
                a.id,
                { parentId: null },
                createRestrictedActor(PermissionName.PATH_UPDATE, reachable),
            )).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });

        // The verdict above is taken on rows read before the write
        // transaction. A rename committed in between must be authorized again
        // against the path the write lands on.
        describe('a rename committed between the read and the write', () => {
            const renameConcurrently = (folder: Path, child: Path | undefined, name: string) => {
                repository.beforeTransaction = async () => {
                    await repository.save({
                        ...folder,
                        name,
                        path: name,
                    });

                    if (child) {
                        await repository.save({ ...child, path: `${name}/${child.name}` });
                    }
                };
            };

            it('should open one transaction when nothing changed', async () => {
                const analyses = seedPath({ name: 'analyses', path: 'analyses' });
                const a = seedPath({
                    name: 'a',
                    path: 'analyses/a',
                    parentId: analyses.id,
                });

                await service.update(a.id, { name: 'b' }, createRestrictedActor(PermissionName.PATH_UPDATE, reachable));

                expect(repository.transactionCalls).toBe(1);
            });

            it('should refuse the write when an ancestor rename moved the folder out of reach', async () => {
                const analyses = seedPath({ name: 'analyses', path: 'analyses' });
                const a = seedPath({
                    name: 'a',
                    path: 'analyses/a',
                    parentId: analyses.id,
                });

                renameConcurrently(analyses, a, 'other');

                await expect(service.update(
                    a.id,
                    { name: 'b' },
                    createRestrictedActor(PermissionName.PATH_UPDATE, reachable),
                )).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
                expect((await repository.findOneById(a.id))!.path).toBe('other/a');
            });

            it('should refuse the write when the new parent was renamed out of reach', async () => {
                const analyses = seedPath({ name: 'analyses', path: 'analyses' });
                const target = seedPath({
                    name: 'target',
                    path: 'analyses/target',
                    parentId: analyses.id,
                });
                const a = seedPath({
                    name: 'a',
                    path: 'analyses/a',
                    parentId: analyses.id,
                });

                repository.beforeTransaction = async () => {
                    await repository.save({
                        ...target,
                        parentId: null,
                        path: 'target',
                    });
                };

                await expect(service.update(
                    a.id,
                    { parentId: target.id },
                    createRestrictedActor(PermissionName.PATH_UPDATE, reachable),
                )).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
                expect((await repository.findOneById(a.id))!.path).toBe('analyses/a');
            });

            it('should answer a conflict when the folder never stabilizes', async () => {
                const a = seedPath({ name: 'a', path: 'a' });

                let counter = 0;

                repository.beforeTransaction = async () => {
                    const row = await repository.findOneById(a.id);

                    counter += 1;
                    await repository.save({ ...row!, displayName: `concurrent-${counter}` });
                };

                await expect(service.update(a.id, { name: 'b' }, createAllowAllActor()))
                    .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });
                expect(repository.transactionCalls).toBe(3);
                expect((await repository.findOneById(a.id))!.path).toBe('a');
            });
        });
    });

    describe('create with a restricted grant', () => {
        const reachable = (attributes: Record<string, any>) => typeof attributes.path === 'string' &&
            (attributes.path === 'analyses' || attributes.path.startsWith('analyses/'));

        const renameConcurrently = (folder: Path, name: () => string) => {
            repository.beforeTransaction = async () => {
                const next = name();

                await repository.save({
                    ...folder,
                    name: next,
                    path: next,
                });
            };
        };

        it('should open one transaction when the parent did not change', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });

            const result = await service.create(
                {
                    name: 'a',
                    parentId: analyses.id,
                    realmId,
                },
                createRestrictedActor(PermissionName.PATH_CREATE, reachable),
            );

            expect(result.path).toBe('analyses/a');
            expect(repository.transactionCalls).toBe(1);
        });

        it('should refuse the write when the parent was renamed out of reach', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });

            renameConcurrently(analyses, () => 'other');

            await expect(service.create(
                {
                    name: 'a',
                    parentId: analyses.id,
                    realmId,
                },
                createRestrictedActor(PermissionName.PATH_CREATE, reachable),
            )).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
            expect(await repository.findOneBy({ parentId: analyses.id })).toBeNull();
        });

        it('should authorize the path the write lands on', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });
            const actor = createAllowAllActor();

            renameConcurrently(analyses, () => 'other');

            const result = await service.create({
                name: 'a',
                parentId: analyses.id,
                realmId,
            }, actor);

            expect(result.path).toBe('other/a');

            const evaluated = actor.permissionEvaluator.evaluateCalls
                .filter((call) => call.name === PermissionName.PATH_CREATE)
                .map((call) => call.data!.get<Record<string, any>>(BuiltInPolicyType.ATTRIBUTES).path);

            expect(evaluated.at(-1)).toBe('other/a');
        });

        it('should answer a conflict when the parent never stabilizes', async () => {
            const analyses = seedPath({ name: 'analyses', path: 'analyses' });

            let counter = 0;

            renameConcurrently(analyses, () => {
                counter += 1;

                return `concurrent-${counter}`;
            });

            await expect(service.create({
                name: 'a',
                parentId: analyses.id,
                realmId,
            }, createAllowAllActor()))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_CONFLICT });
            expect(repository.transactionCalls).toBe(3);
            expect(await repository.findOneBy({ parentId: analyses.id })).toBeNull();
        });
    });

    describe('delete', () => {
        it('should delete an existing folder', async () => {
            const entity = seedPath({
                name: 'sales',
                path: 'sales',
            });

            const result = await service.delete(entity.id, createAllowAllActor());

            expect(result.id).toBe(entity.id);

            expect(await repository.findOneById(entity.id)).toBeNull();
        });

        it('should throw NotFoundError when entity does not exist', async () => {
            await expect(
                service.delete(randomUUID(), createAllowAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should throw when actor lacks permission', async () => {
            const entity = seedPath({
                name: 'sales',
                path: 'sales',
            });

            await expect(
                service.delete(entity.id, createDenyAllActor()),
            ).rejects.toMatchObject({ code: ErrorCode.PERMISSION_DENIED });
        });
    });
});
