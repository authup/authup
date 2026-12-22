/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { ErrorCode } from '@authup/errors';
import { EntityConflictError } from 'repoly';
import { PATH_MAX_DEPTH, PATH_SEGMENT_MAX_LENGTH } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { assertPathAssignable, ensurePath } from '../../../../../src/core/entities/path/helpers.ts';
import { createFakePath } from '../../../../utils/domains/index.ts';
import { FakePathRepository } from './fake-repository.ts';

describe('core/entities/path/helpers', () => {
    let repository: FakePathRepository;
    let realmId: string;

    beforeEach(() => {
        repository = new FakePathRepository();
        realmId = randomUUID();
    });

    it('should create the missing chain once and answer the leaf', async () => {
        const leaf = await ensurePath(repository, realmId, 'sales/berlin/east');

        expect(leaf.path).toBe('sales/berlin/east');
        expect(leaf.name).toBe('east');
        expect(leaf.realmId).toBe(realmId);

        const middle = await repository.findOneBy({
            realmId,
            path: 'sales/berlin',
        });

        expect(leaf.parentId).toBe(middle!.id);

        const root = await repository.findOneBy({
            realmId,
            path: 'sales',
        });

        expect(root!.parentId).toBeNull();
        expect(middle!.parentId).toBe(root!.id);

        expect((await repository.findManyBy({ realmId })).length).toBe(3);
    });

    it('should create a global chain next to a realm chain of the same path', async () => {
        await ensurePath(repository, realmId, 'a/b');

        const leaf = await ensurePath(repository, null, 'a/b');

        expect(leaf.realmId).toBeNull();
        expect((await repository.findManyBy({ realmId: null })).map((entity) => entity.path)).toEqual(['a', 'a/b']);
        expect((await repository.findManyBy({ realmId })).length).toBe(2);
    });

    it('should be idempotent', async () => {
        const first = await ensurePath(repository, realmId, 'sales/berlin/east');
        const second = await ensurePath(repository, realmId, 'sales/berlin/east');

        expect(second.id).toBe(first.id);
        expect((await repository.findManyBy({ realmId })).length).toBe(3);
    });

    it('should canonicalize and refuse a malformed path', async () => {
        expect((await ensurePath(repository, realmId, ' Sales/Berlin ')).path).toBe('sales/berlin');

        await expect(
            ensurePath(repository, realmId, '/sales'),
        ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

        await expect(
            ensurePath(repository, realmId, 'sales//berlin'),
        ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });
    });

    it('should refuse a chain deeper than the maximum depth', async () => {
        const segments : string[] = [];

        for (let i = 0; i < PATH_MAX_DEPTH + 1; i++) {
            segments.push(`s${i}`);
        }

        await expect(
            ensurePath(repository, realmId, segments.join('/')),
        ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

        expect((await repository.findManyBy({ realmId })).length).toBe(0);
    });

    it('should refuse a segment longer than the maximum segment length', async () => {
        // the segment bound is the validator's on an API write, and ensurePath
        // runs no validator: a provisioning file reaches it directly
        const segment = 'a'.repeat(PATH_SEGMENT_MAX_LENGTH + 1);

        await expect(
            ensurePath(repository, realmId, `sales/${segment}`),
        ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

        expect((await repository.findManyBy({ realmId })).length).toBe(0);
    });

    it('should survive losing the unique race', async () => {
        // the concurrent caller's row is not visible to the first attempt,
        // whose insert the adapter reports as a conflict
        vi.spyOn(repository, 'save').mockRejectedValueOnce(new EntityConflictError({ entity: 'path' }));

        repository.beforeTransaction = () => {
            if (repository.transactionCalls === 2) {
                repository.seed(createFakePath({
                    name: 'sales',
                    path: 'sales',
                    parentId: null,
                    realmId,
                }));
            }
        };

        const leaf = await ensurePath(repository, realmId, 'sales');
        const winner = await repository.findOneBy({
            realmId,
            path: 'sales',
        });

        expect(leaf.id).toBe(winner!.id);
        expect((await repository.findManyBy({ realmId })).length).toBe(1);
    });

    describe('assertPathAssignable', () => {
        it.each([
            ['a folder of the realm of the row', (realm: string) => realm, (realm: string) => realm],
            ['a realm id spelled in another case', (realm: string) => realm.toUpperCase(), (realm: string) => realm],
            ['a global folder for a row of a realm', () => null, (realm: string) => realm],
            ['a global folder for a global row', () => null, () => null],
        ])('should accept %s', async (_name, folderRealm, rowRealm) => {
            const folder = repository.seed(createFakePath({ realmId: folderRealm(realmId) }));

            await expect(assertPathAssignable(repository, folder.id, rowRealm(realmId))).resolves.toBeUndefined();
        });

        it('should refuse a folder of another realm', async () => {
            const folder = repository.seed(createFakePath({ realmId: randomUUID() }));

            await expect(assertPathAssignable(repository, folder.id, realmId))
                .rejects.toThrow('The path belongs to another realm.');
        });

        it('should refuse a folder of a realm for a global row', async () => {
            const folder = repository.seed(createFakePath({ realmId }));

            await expect(assertPathAssignable(repository, folder.id, null))
                .rejects.toThrow('The path belongs to another realm.');
        });

        it('should refuse a folder that does not exist', async () => {
            await expect(assertPathAssignable(repository, randomUUID(), realmId))
                .rejects.toThrow('The path does not exist.');
        });

        it('should refuse a folder when no folder repository is given', async () => {
            await expect(assertPathAssignable(undefined, randomUUID(), realmId))
                .rejects.toThrow('Paths are not available.');
        });
    });
});
