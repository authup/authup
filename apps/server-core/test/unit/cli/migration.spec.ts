/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';
import { DataSource } from 'typeorm';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { MIGRATION_DATABASE_LOCK } from '../../../src/app/modules/database/index.ts';
import { MigrationOperation, executeMigrationOperation } from '../../../src/cli/commands/migration.ts';

const lock = vi.hoisted(() => ({
    held: false,
    names: [] as string[],
    runner: undefined as unknown,
}));

// better-sqlite3 has no lock (the lock options run it as a passthrough), so
// the lock is observed here; the mysql/postgres spec next to this one holds a
// real one.
vi.mock('typeorm-extension', async (importOriginal) => ({
    ...await importOriginal<Record<string, unknown>>(),
    withDatabaseLock: async (
        source: DataSource | QueryRunner,
        name: string,
        fn: (queryRunner: QueryRunner) => Promise<unknown>,
    ) => {
        const queryRunner = source instanceof DataSource ? source.createQueryRunner() : source;

        lock.names.push(name);
        lock.held = true;
        lock.runner = queryRunner;

        try {
            return await fn(queryRunner);
        } finally {
            lock.held = false;

            if (queryRunner !== source) {
                await queryRunner.release();
            }
        }
    },
}));

type Call = {
    operation: string,
    locked: boolean,
    onLockRunner?: boolean,
    inTransaction?: boolean,
};

const calls = vi.hoisted(() => [] as Call[]);

// The migration runs on the connection holding the lock: one taking a second
// connection waits forever on a pool of one.
class ProbeMigration1700000000000 implements MigrationInterface {
    name = 'ProbeMigration1700000000000';

    async up(queryRunner: QueryRunner): Promise<void> {
        calls.push({
            operation: 'run',
            locked: lock.held,
            onLockRunner: queryRunner === lock.runner,
            inTransaction: queryRunner.isTransactionActive,
        });
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        calls.push({
            operation: 'revert',
            locked: lock.held,
            onLockRunner: queryRunner === lock.runner,
            inTransaction: queryRunner.isTransactionActive,
        });
    }
}

describe('src/cli/commands/migration', () => {
    let dataSource: DataSource;

    beforeEach(async () => {
        lock.names = [];
        calls.length = 0;

        dataSource = new DataSource({
            type: 'better-sqlite3',
            database: ':memory:',
            migrations: [ProbeMigration1700000000000],
            migrationsTransactionMode: 'none',
        });
        await dataSource.initialize();

        vi.spyOn(dataSource, 'showMigrations').mockImplementation(async () => {
            calls.push({ operation: 'status', locked: lock.held });

            return false;
        });
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await dataSource.destroy();
    });

    it('should apply the migrations under the migration lock, in the data source transaction mode', async () => {
        await executeMigrationOperation(dataSource, MigrationOperation.RUN);

        expect(lock.names).toEqual([MIGRATION_DATABASE_LOCK]);
        expect(calls).toEqual([{
            operation: 'run',
            locked: true,
            onLockRunner: true,
            inTransaction: false,
        }]);
    });

    it('should revert under the migration lock, in one transaction', async () => {
        await executeMigrationOperation(dataSource, MigrationOperation.RUN);
        lock.names = [];
        calls.length = 0;

        await executeMigrationOperation(dataSource, MigrationOperation.REVERT);

        expect(lock.names).toEqual([MIGRATION_DATABASE_LOCK]);
        expect(calls).toEqual([{
            operation: 'revert',
            locked: true,
            onLockRunner: true,
            inTransaction: true,
        }]);
    });

    it('should report the status without the lock', async () => {
        await executeMigrationOperation(dataSource, MigrationOperation.STATUS);

        expect(lock.names).toEqual([]);
        expect(calls).toEqual([{ operation: 'status', locked: false }]);
    });

    it('should refuse an operation it has no branch for', async () => {
        await expect(executeMigrationOperation(dataSource, MigrationOperation.GENERATE)).rejects.toThrow();

        expect(lock.names).toEqual([]);
        expect(calls).toEqual([]);
    });
});
