/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { ErrorCode } from '@authup/errors';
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
    UserEntity,
    UserRepositoryAdapter,
} from '../../../../src/index.ts';
import { sanitizeError } from '../../../../src/utils/index.ts';
import { createTestApplication } from '../../../app/index.ts';
import { createFakeUser } from '../../../utils/index.ts';

// sqlite does not say which foreign key was violated.
describe.skipIf(!['mysql', 'postgres'].includes(process.env.DB_TYPE ?? ''))('adapters/database/relation-error', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should name the relation the database refuses', async () => {
        const repository = new UserRepositoryAdapter({
            repository: suite.dataSource.getRepository(UserEntity),
            realmRepository: suite.dataSource.getRepository(RealmEntity),
        }, suite.container.resolve(DatabaseInjectionKey.QueryCache));

        const input = await repository
            .save(repository.create({ ...createFakeUser(), realmId: randomUUID() }))
            .catch((e: unknown) => e);

        const error = sanitizeError(input);

        expect(error.code).toEqual(ErrorCode.ENTITY_RELATION_INVALID);
        expect(error.message).toContain('Relation: realm.');
    });
});
