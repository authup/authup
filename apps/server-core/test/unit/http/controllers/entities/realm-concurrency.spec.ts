/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm } from '@authup/core-kit';
import { isEntityConflictError } from '@authup/errors';
import { isClientError } from 'hapic';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    DatabaseInjectionKey,
    RealmEntity,
    RealmRepositoryAdapter,
} from '../../../../../src/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeRealm } from '../../../../utils/index.ts';

// Two concurrent first writes of one realm setting both insert its row: the
// loser meets the unique index (#4029). sqlite runs one write at a time.
const concurrent = ['mysql', 'postgres'].includes(process.env.DB_TYPE ?? '');

describe.skipIf(!concurrent)('http/controllers/realm (concurrency)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should answer a concurrent first settings write with 202 or 409, never 500', async () => {
        const statuses : number[] = [];

        for (let i = 0; i < 10; i++) {
            const { data: realm } = await suite.client.realm.create(createFakeRealm());

            const results = await Promise.allSettled([
                suite.client.realm.update(realm.id, { registrationEnabled: false }),
                suite.client.realm.update(realm.id, { registrationEnabled: false }),
            ]);

            for (const result of results) {
                if (result.status === 'fulfilled') {
                    statuses.push(202);
                } else if (isClientError(result.reason) && result.reason.response) {
                    statuses.push(result.reason.response.status);
                } else {
                    throw result.reason;
                }
            }

            const { data: stored } = await suite.client.realm.getOne(realm.id);

            expect(stored.registrationEnabled).toEqual(false);
        }

        expect(statuses.filter((status) => status !== 202 && status !== 409)).toEqual([]);
    });

    it('should answer a concurrent first settings save with a realm conflict', async () => {
        const realms = new RealmRepositoryAdapter(
            suite.dataSource.getRepository(RealmEntity),
            suite.container.resolve(DatabaseInjectionKey.QueryCache),
        );

        const update = async (id: string) : Promise<Realm> => {
            const entity = await realms.findOneBy({ id });

            return realms.save(realms.merge(entity!, { registrationEnabled: false }));
        };

        for (let i = 0; i < 10; i++) {
            const realm = await realms.save(realms.create(createFakeRealm()));

            const results = await Promise.allSettled([update(realm.id), update(realm.id)]);

            for (const result of results) {
                if (result.status === 'rejected') {
                    expect(isEntityConflictError(result.reason), String(result.reason)).toBe(true);
                }
            }
        }
    });
});
