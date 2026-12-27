/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityConflictError, EntityDeadlockError } from 'repoly';
import type { EntityManager } from 'typeorm';
import { QueryFailedError } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { runPathTransaction } from '../../../../src/app/modules/database/repositories/path/unwind.ts';

function createManager() : EntityManager {
    const dataSource = { options: { type: 'postgres' } };
    const manager = {
        connection: dataSource,
        dataSource,
        transaction: (fn: (manager: EntityManager) => Promise<unknown>) => fn(manager),
        query: async () => [],
    } as unknown as EntityManager;

    return manager;
}

function createDeadlock() {
    return new QueryFailedError('UPDATE ...', [], Object.assign(new Error('deadlock detected'), { code: '40P01' }));
}

describe('runPathTransaction', () => {
    it.each([
        ['the driver', () => createDeadlock()],
        ['repoly', () => new EntityDeadlockError({ entity: 'path', cause: createDeadlock() })],
        ['the refused commit', () => new Error('The transaction was aborted.', { cause: createDeadlock() })],
    ])('should run again after a deadlock reported by %s', async (_name, createError) => {
        let attempts = 0;

        const output = await runPathTransaction(createManager(), async () => {
            attempts++;

            if (attempts === 1) {
                throw createError();
            }

            return 'done';
        });

        expect(output).toEqual('done');
        expect(attempts).toEqual(2);
    });

    it('should not run again after another error', async () => {
        let attempts = 0;

        await expect(runPathTransaction(createManager(), async () => {
            attempts++;

            throw new EntityConflictError({ entity: 'path' });
        })).rejects.toThrow('The path already exists.');

        expect(attempts).toEqual(1);
    });
});
