/*
 * Copyright (c) 2022-2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { UserEntity } from '../../../../../src/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeUser } from '../../../../utils/index.ts';

describe('http/controller/password', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should attempt password forgot', async () => {
        const response = await suite.client
            .user
            .passwordForgot({ name: 'admin' });

        expect(response.resetExpires).toBeDefined();
    });

    it('should reset the account that verified an address several accounts carry', async () => {
        const email = 'shared-address@example.com';

        const { data: older } = await suite.client.user.create(createFakeUser({ email }));
        const { data: inactive } = await suite.client.user.create(createFakeUser({ email, active: false }));
        const { data: verified } = await suite.client.user.create(createFakeUser({ email, emailVerified: true }));

        await suite.client.user.passwordForgot({ email });

        const rows = await suite.dataSource.getRepository(UserEntity)
            .createQueryBuilder('user')
            .addSelect('user.resetHash')
            .where('user.id IN (:...ids)', { ids: [older.id, inactive.id, verified.id] })
            .getMany();

        expect(rows).toHaveLength(3);
        expect(rows.filter((row) => row.resetHash).map((row) => row.id)).toEqual([verified.id]);
    });
});
