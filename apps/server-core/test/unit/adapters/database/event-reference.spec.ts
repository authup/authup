/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Event } from '@authup/core-kit';
import { EventName, EventScope } from '@authup/core-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { EventEntity, EventReferenceEntity } from '../../../../src/adapters/database/domains/index.ts';
import { EventRepositoryAdapter } from '../../../../src/app/modules/database/repositories/index.ts';
import type { EventCreateInput } from '../../../../src/core/index.ts';
import { createTestDatabaseApplication } from '../../../app/index.ts';

describe('adapters/database/domains/event-reference', () => {
    const suite = createTestDatabaseApplication();
    let repository : EventRepositoryAdapter;

    beforeAll(async () => {
        await suite.setup();
        repository = new EventRepositoryAdapter(suite.dataSource.getRepository<Event>(EventEntity));
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const build = (extra: EventCreateInput) => repository.create({
        scope: EventScope.IDENTITY,
        name: EventName.LOGIN,
        ...extra,
    });

    it('should persist the references of a saved event', async () => {
        const userId = randomUUID();
        const roleId = randomUUID();

        const event = await repository.save(build({
            references: [
                { refType: 'user', refId: userId },
                { refType: 'role', refId: roleId },
            ],
        }));

        const rows = await suite.dataSource.getRepository(EventReferenceEntity).findBy({ eventId: event.id });

        expect(rows.map((r) => `${r.refType}:${r.refId}`).sort())
            .toEqual([`role:${roleId}`, `user:${userId}`].sort());
        expect(new Set(rows.map((r) => r.id)).size).toEqual(2);
    });

    it('should persist the references through the caller\'s transaction', async () => {
        const userId = randomUUID();

        const event = await suite.dataSource.transaction((manager) => repository.save(build({ references: [{ refType: 'user', refId: userId }] }), { transaction: manager }));

        const rows = await suite.dataSource.getRepository(EventReferenceEntity).findBy({ eventId: event.id });

        expect(rows.map((r) => `${r.refType}:${r.refId}`)).toEqual([`user:${userId}`]);
    });

    it('should delete the references with the retention sweep', async () => {
        const event = await repository.save(build({
            expiring: true,
            expiresAt: new Date(Date.now() - 60_000).toISOString(),
            references: [{ refType: 'user', refId: randomUUID() }],
        }));

        const deleted = await repository.deleteExpired(new Date().toISOString());

        expect(deleted).toBeGreaterThan(0);

        const count = await suite.dataSource.getRepository(EventReferenceEntity).countBy({ eventId: event.id });

        expect(count).toEqual(0);
    });
});
