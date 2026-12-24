/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Realm, User } from '@authup/core-kit';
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
    UserEntity,
    UserRepositoryAdapter,
} from '../../../../src/index.ts';
import { createTestApplication } from '../../../app/index.ts';
import { createFakeUser } from '../../../utils/index.ts';

// The row lock of the repository transaction(fn) seam is FOR NO KEY UPDATE on
// postgres (#4064): an FK child insert, whose check takes FOR KEY SHARE on the
// parent, must not wait for it, while a second writer still does.
describe.skipIf(process.env.DB_TYPE !== 'postgres')('adapters/database/row-lock (postgres)', () => {
    const suite = createTestApplication();

    let realm: Realm;
    let userRepository: UserRepositoryAdapter;

    beforeAll(async () => {
        await suite.setup();

        const realmRepository = suite.dataSource.getRepository(RealmEntity);
        const queryCache = suite.container.resolve(DatabaseInjectionKey.QueryCache);

        realm = await new RealmRepositoryAdapter(realmRepository, queryCache).resolve('', true);
        userRepository = new UserRepositoryAdapter({
            repository: suite.dataSource.getRepository(UserEntity),
            realmRepository,
        }, queryCache);
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function runWithLockTimeout(sql: string, parameters: unknown[]) : Promise<void> {
        const runner = suite.dataSource.createQueryRunner();

        try {
            await runner.startTransaction();
            await runner.query('SET LOCAL lock_timeout = \'500ms\'');
            await runner.query(sql, parameters);
            await runner.commitTransaction();
        } catch (e) {
            await runner.rollbackTransaction();

            throw e;
        } finally {
            await runner.release();
        }
    }

    it('should not block an FK child insert while the parent row is locked', async () => {
        const user = await userRepository.save(userRepository.create({
            ...createFakeUser(),
            realmId: realm.id,
        }) as User);

        await userRepository.transaction(async (repository) => {
            const locked = await repository.findOneBy({ id: user.id });

            expect(locked?.id).toEqual(user.id);

            await expect(runWithLockTimeout(
                'INSERT INTO auth_user_attributes (id, name, value, user_id, realm_id) VALUES ($1, $2, $3, $4, $5)',
                [randomUUID(), 'locked-parent', 'value', user.id, realm.id],
            )).resolves.toBeUndefined();

            await expect(runWithLockTimeout(
                'SELECT id FROM auth_users WHERE id = $1 FOR NO KEY UPDATE',
                [user.id],
            )).rejects.toMatchObject({ driverError: { code: '55P03' } });
        }, { lock: 'write-non-key' });
    });
});
