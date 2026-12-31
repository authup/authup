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
    owner: {
        type: 'user',
        id: '0198f0a0-0000-7000-8000-00000000000a',
        realmId: '0198f0a0-0000-7000-8000-00000000000b',
        realmName: 'one',
        clientId: null,
    },
    expiresAt: 1_800_000_000_123,
    lastUsedAt: 1_700_000_000_456,
    createdBy: {
        type: 'user',
        id: '0198f0a0-0000-7000-8000-00000000000a',
        name: 'Anna',
    },
});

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
        it('answers a record as it was inserted, absent members absent', async () => {
            const repository = await create();
            const realm = build(2, { realmId: '0198f0a0-0000-7000-8000-00000000000b', realmName: 'one' });
            const records = [FULL, realm, build(3)];

            for (const record of records) {
                await repository.insert(record);
                assert.deepEqual(await repository.findOneById(record.id), record);
                assert.deepEqual(await repository.findOneByHash(record.hash), record);
            }

            assert.deepEqual(await repository.findMany(), records);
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

                assert.deepEqual(record, FULL);
                record!.grants.length = 0;
            }

            assert.deepEqual(await repository.findOneById(FULL.id), FULL);
        });

        it('refuses a taken name and a taken hash and keeps the first record', async () => {
            const repository = await create();

            await repository.insert(FULL);

            for (const record of [build(2, { name: FULL.name }), build(2, { hash: FULL.hash })]) {
                await assert.rejects(repository.insert(record), { code: ErrorCode.ENTITY_CONFLICT });
            }

            assert.deepEqual(await repository.findMany(), [FULL]);
        });

        it('lets one of two concurrent inserts of a name through', async () => {
            const repository = await create();
            const results = await Promise.allSettled([
                repository.insert(build(1, { name: 'same' })),
                repository.insert(build(2, { name: 'same' })),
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
            assert.deepEqual(await repository.findMany(), [build(2)]);

            // the name is free again
            await repository.insert(build(3, { name: FULL.name }));
        });

        it('sets the last use alone and brings no removed record back', async () => {
            const repository = await create();

            await repository.insert(FULL);
            await repository.setLastUsedAt(FULL.id, 1_900_000_000_789);
            assert.deepEqual(await repository.findOneByHash(FULL.hash), { ...FULL, lastUsedAt: 1_900_000_000_789 });

            await repository.remove(FULL.id);
            await repository.setLastUsedAt(FULL.id, 1);
            assert.deepEqual(await repository.findMany(), []);
        });
    });
}
