/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AuthupError } from '@authup/errors';
import type { MigrationInterface } from 'typeorm';
import { DataSource } from 'typeorm';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { assertNoPendingMigrations } from '../../../../../src/app/modules/database/migration.ts';

class ProbeMigration1700000000000 implements MigrationInterface {
    name = 'ProbeMigration1700000000000';

    async up(): Promise<void> {
        // nothing to apply
    }

    async down(): Promise<void> {
        // nothing to revert
    }
}

describe('app/modules/database/migration', () => {
    let dataSource: DataSource;

    beforeEach(async () => {
        dataSource = new DataSource({
            type: 'better-sqlite3',
            database: ':memory:',
            migrations: [ProbeMigration1700000000000],
        });
        await dataSource.initialize();
    });

    afterEach(async () => {
        await dataSource.destroy();
    });

    it('should throw when migrations are pending', async () => {
        await expect(assertNoPendingMigrations(dataSource)).rejects.toThrow(AuthupError);
        await expect(assertNoPendingMigrations(dataSource)).rejects.toThrow(/migration/);
    });

    it('should write nothing while verifying', async () => {
        await expect(assertNoPendingMigrations(dataSource)).rejects.toThrow(AuthupError);

        const queryRunner = dataSource.createQueryRunner();

        try {
            await expect(queryRunner.hasTable('migrations')).resolves.toEqual(false);
        } finally {
            await queryRunner.release();
        }
    });

    it('should resolve when no migrations are pending', async () => {
        await dataSource.runMigrations();

        await expect(assertNoPendingMigrations(dataSource)).resolves.toEqual(true);
    });

    it('should report a migration-less data source for the synchronize path', async () => {
        // the sqlite shape: the options carry no migrations at all, so
        // nothing can be pending and the caller still has to create the
        // schema. The predicate is the options, never a dialect compare.
        const variants: unknown[] = [undefined, [], {}];

        for (const migrations of variants) {
            const source = { options: { migrations } } as unknown as DataSource;

            await expect(assertNoPendingMigrations(source)).resolves.toEqual(false);
        }
    });
});
