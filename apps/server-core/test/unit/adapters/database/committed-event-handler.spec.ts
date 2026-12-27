/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { DomainEventPublisher } from '@authup/server-kit';
import type { EntityManager } from 'typeorm';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { CommittedEventHandler, DatabaseInjectionKey, RoleEntity } from '../../../../src/index.ts';
import { createTestApplication } from '../../../app/index.ts';

describe('adapters/database/committed-event-handler', () => {
    const suite = createTestApplication();

    let delivered: string[];
    let open: boolean[];

    beforeAll(async () => {
        await suite.setup();

        const publisher = suite.container.resolve(DatabaseInjectionKey.DomainEventPublisher) as DomainEventPublisher;
        const realtime = new DomainEventPublisher();

        realtime.register({
            async handle({ content, transaction }) {
                delivered.push(`${content.data.name} ${content.event}`);
                open.push(!!(transaction as EntityManager).queryRunner?.isTransactionActive);
            },
        });

        const handler = new CommittedEventHandler(realtime);

        publisher.register(handler);
        suite.dataSource.subscribers.push(handler);
    });

    beforeEach(() => {
        delivered = [];
        open = [];
    });

    afterAll(async () => {
        await suite.teardown();
    });

    const save = (manager: EntityManager, name: string) => {
        const repository = manager.getRepository(RoleEntity);

        return repository.save(repository.create({ name }));
    };

    const unique = (name: string) => `${name}-${randomUUID()}`;

    it('delivers the events of a transaction in order, once it committed', async () => {
        const [a, b] = [unique('a'), unique('b')];

        await suite.dataSource.transaction(async (manager) => {
            const role = await save(manager, a);

            await save(manager, b);
            await manager.getRepository(RoleEntity).remove(role);

            expect(delivered).toEqual([]);
        });

        expect(delivered).toEqual([`${a} created`, `${b} created`, `${a} deleted`]);
        expect(open).toEqual([false, false, false]);
    });

    it('delivers the event of a single write', async () => {
        const name = unique('single');

        await save(suite.dataSource.manager, name);

        expect(delivered).toEqual([`${name} created`]);
    });

    it('delivers nothing of a transaction that was rolled back', async () => {
        await expect(suite.dataSource.transaction(async (manager) => {
            await save(manager, unique('gone'));

            throw new Error('refused');
        })).rejects.toThrow('refused');

        expect(delivered).toEqual([]);

        // and the connection starts over
        const name = unique('next');

        await suite.dataSource.transaction((manager) => save(manager, name));

        expect(delivered).toEqual([`${name} created`]);
    });

    it('drops the events of a savepoint that was rolled back, and keeps a released one for the outer commit', async () => {
        const [outer, released] = [unique('outer'), unique('released')];

        await suite.dataSource.transaction(async (manager) => {
            await save(manager, outer);

            await manager.transaction((nested) => save(nested, released));

            await manager.transaction(async (nested) => {
                await save(nested, unique('gone'));

                throw new Error('refused');
            }).catch(() => undefined);

            expect(delivered).toEqual([]);
        });

        expect(delivered).toEqual([`${outer} created`, `${released} created`]);
    });

    it('delivers the row as it was written', async () => {
        const name = unique('snapshot');

        await suite.dataSource.transaction(async (manager) => {
            const role = await save(manager, name);

            role.name = 'changed later';
        });

        expect(delivered).toEqual([`${name} created`]);
    });
});
