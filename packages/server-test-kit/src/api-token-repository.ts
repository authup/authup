/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import assert from 'node:assert/strict';
import type { ApiTokenRecord, IApiTokenRepository } from '@authup/api-token';
import { ErrorCode } from '@authup/errors';

export type TestRunner = {
    describe: (name: string, fn: () => void) => unknown,
    it: (name: string, fn: () => Promise<void>) => unknown,
};

function build(index: number, input: Partial<ApiTokenRecord> = {}) : ApiTokenRecord {
    return {
        id: `0198f0a0-0000-7000-8000-00000000000${index}`,
        name: `token-${index}`,
        grants: [{
            permission: {
                name: 'post_read',
                realmId: null,
                clientId: null,
            },
            realmScope: 'own',
            policies: [],
        }],
        isOwned: false,
        createdAt: 1_700_000_000_000 + index,
        createdBy: { type: 'user', id: '0198f0a0-0000-7000-8000-00000000000a' },
        hash: `${index}`.repeat(64),
        ...input,
    };
}

const FULL = build(1, {
    grants: [{
        permission: {
            name: 'post_update',
            realmId: '0198f0a0-0000-7000-8000-00000000000b',
            clientId: null,
        },
        realmScope: 'ownOrNull',
        policies: [
            { type: 'date', end: 5_000 },
            {
                type: 'composite',
                decisionStrategy: 'affirmative',
                children: [{ type: 'attributes', query: { tags: { $in: ['a', 1, null, true] } } }],
            },
        ],
    }],
    isOwned: true,
    expiresAt: 1_800_000_000_123,
    lastUsedAt: 1_700_000_000_456,
    createdBy: {
        type: 'client',
        id: '0198f0a0-0000-7000-8000-00000000000a',
        realmId: '0198f0a0-0000-7000-8000-00000000000b',
        realmName: 'one',
        clientId: '0198f0a0-0000-7000-8000-00000000000a',
        name: 'Anna',
    },
});

/** Without what a storage answers as null, which counts as absent. */
function clean(record: ApiTokenRecord | undefined) : ApiTokenRecord | undefined {
    return record && Object.fromEntries(
        Object.entries(record).filter(([, value]) => value !== null && value !== undefined),
    ) as ApiTokenRecord;
}

/**
 * What every storage of API tokens does. `create` answers an empty storage for
 * each test; the runner is that of the caller, none is imported here.
 */
export function describeApiTokenRepositoryContract(
    runner: TestRunner,
    name: string,
    create: () => IApiTokenRepository | Promise<IApiTokenRepository>,
) : void {
    const { describe, it } = runner;

    describe(`${name} as a storage of API tokens`, () => {
        it('answers a record as it was inserted, an absent member absent or null', async () => {
            const repository = await create();
            const records = [FULL, build(2)];

            for (const record of records) {
                await repository.insert(record);
                assert.deepEqual(clean(await repository.findOneById(record.id)), record);
                assert.deepEqual(clean(await repository.findOneByHash(record.hash)), record);
            }

            assert.deepEqual((await repository.findMany()).map((record) => clean(record)), records);
        });

        it('answers isOwned as a boolean, never as 0 or 1', async () => {
            const repository = await create();

            await repository.insert(FULL);
            await repository.insert(build(2));

            const records = [
                ...await repository.findMany(),
                await repository.findOneById(FULL.id),
                await repository.findOneByHash(FULL.hash),
            ];

            assert.deepEqual(records.map((record) => record!.isOwned), [true, false, true, true]);
        });

        it('answers undefined, or nothing, for what is not there', async () => {
            const repository = await create();

            assert.deepEqual(await repository.findMany(), []);
            assert.equal(await repository.findOneById(FULL.id), undefined);
            assert.equal(await repository.findOneByHash(FULL.hash), undefined);
        });

        it('shares no object with its caller', async () => {
            const repository = await create();
            const input = structuredClone(FULL);

            await repository.insert(input);
            input.grants.length = 0;

            for (const read of [
                () => repository.findOneById(FULL.id),
                () => repository.findOneByHash(FULL.hash),
                async () => (await repository.findMany())[0],
            ]) {
                const record = await read();

                assert.deepEqual(clean(record), FULL);
                record!.grants.length = 0;
            }

            assert.deepEqual(clean(await repository.findOneById(FULL.id)), FULL);
        });

        it('refuses a taken hash and keeps the first record', async () => {
            const repository = await create();

            await repository.insert(FULL);
            await assert.rejects(repository.insert(build(2, { hash: FULL.hash })), { code: ErrorCode.ENTITY_CONFLICT });

            assert.deepEqual((await repository.findMany()).map((record) => clean(record)), [FULL]);
        });

        it('takes a name twice', async () => {
            const repository = await create();

            await repository.insert(build(1, { name: 'laptop' }));
            await repository.insert(build(2, { name: 'laptop' }));
            assert.equal((await repository.findMany()).length, 2);
        });

        it('lets one of two concurrent inserts of a hash through', async () => {
            const repository = await create();
            const results = await Promise.allSettled([
                repository.insert(build(1, { hash: 'same' })),
                repository.insert(build(2, { hash: 'same' })),
            ]);

            assert.deepEqual(results.map((result) => result.status).toSorted(), ['fulfilled', 'rejected']);
            assert.equal((await repository.findMany()).length, 1);
        });

        it('removes a record once, by every way to find it', async () => {
            const repository = await create();

            await repository.insert(FULL);
            await repository.insert(build(2));

            assert.equal(await repository.remove(FULL.id), true);
            assert.equal(await repository.remove(FULL.id), false);
            assert.equal(await repository.findOneById(FULL.id), undefined);
            assert.equal(await repository.findOneByHash(FULL.hash), undefined);
            assert.deepEqual((await repository.findMany()).map((record) => clean(record)), [build(2)]);
        });

        it('sets the last use alone and brings no removed record back', async () => {
            const repository = await create();

            await repository.insert(FULL);
            await repository.setLastUsedAt(FULL.id, 1_900_000_000_789);
            assert.deepEqual(clean(await repository.findOneByHash(FULL.hash)), { ...FULL, lastUsedAt: 1_900_000_000_789 });

            await repository.remove(FULL.id);
            await repository.setLastUsedAt(FULL.id, 1);
            assert.deepEqual(await repository.findMany(), []);
        });
    });
}
