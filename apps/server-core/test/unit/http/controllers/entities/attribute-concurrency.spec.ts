/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isClientError } from 'hapic';
import { ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT, AttributeKind } from 'repoly';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { RoleAttributeEntity, UserAttributeEntity } from '../../../../../src/adapters/database/domains/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeRole, createFakeUser } from '../../../../utils/index.ts';

// Concurrent writes of new custom attributes to one entity (#4031). The
// bound is held by locking the parent row before counting, which only
// mysql and postgres do. better-sqlite3 takes no lock, and two writers
// interleaving between the count and the insert can pass the bound there.
const rowLockable = ['mysql', 'postgres'].includes(process.env.DB_TYPE ?? '');

const PREFILLED = ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT - 5;

describe.skipIf(!rowLockable)('http/controllers/attribute (concurrency)', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function createPrefilledUser(): Promise<string> {
        const attributes = Object.fromEntries(Array.from({ length: PREFILLED }, (_, i) => [`k${i}`, i]));
        const { data: user } = await suite.client.user.create({ ...createFakeUser(), attributes });

        return user.id;
    }

    async function countAttributes(userId: string): Promise<number> {
        return suite.dataSource.getRepository(UserAttributeEntity).countBy({
            userId,
            kind: AttributeKind.CUSTOM,
        });
    }

    function expectRefusedAsBound(results: PromiseSettledResult<unknown>[]): void {
        for (const result of results) {
            if (result.status === 'rejected') {
                expect(isClientError(result.reason)).toBe(true);
                expect(result.reason.response?.status).toEqual(400);
            }
        }
    }

    it('should hold the bound for concurrent user-attribute creates', async () => {
        const userId = await createPrefilledUser();

        const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => suite.client.userAttribute.create({
            userId,
            name: `concurrent${i}`,
            value: i,
        })));

        expectRefusedAsBound(results);

        const count = await countAttributes(userId);

        expect(count).toBeLessThanOrEqual(ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(count - PREFILLED);
    });

    it('should hold the bound for concurrent user updates adding attributes', async () => {
        const userId = await createPrefilledUser();

        const results = await Promise.allSettled(Array.from({ length: 3 }, (_, i) => suite.client.user.update(userId, { attributes: Object.fromEntries(Array.from({ length: 5 }, (_, j) => [`update${i}x${j}`, j])) })));

        expectRefusedAsBound(results);

        expect(await countAttributes(userId)).toBeLessThanOrEqual(ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    });

    it('should hold the bound for concurrent role updates adding attributes', async () => {
        const attributes = Object.fromEntries(Array.from({ length: PREFILLED }, (_, i) => [`k${i}`, i]));
        const { data: role } = await suite.client.role.create({ ...createFakeRole(), attributes });

        const results = await Promise.allSettled(Array.from({ length: 3 }, (_, i) => suite.client.role.update(role.id, { attributes: Object.fromEntries(Array.from({ length: 5 }, (_, j) => [`update${i}x${j}`, j])) })));

        expectRefusedAsBound(results);

        const count = await suite.dataSource.getRepository(RoleAttributeEntity).countBy({
            roleId: role.id,
            kind: AttributeKind.CUSTOM,
        });

        expect(count).toBeLessThanOrEqual(ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    });
});
