/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Global folders and filed definitions: `auth_paths.realm_id` becomes nullable
 * (NULL = a global folder), and `auth_roles`, `auth_permissions` and
 * `auth_policies` gain a `path_id` that is cleared when the folder is deleted.
 *
 * The expression index `IDX_auth_paths_global_path` (#3559, the one
 * hand-written statement, since an index over an expression cannot be
 * described in entity metadata) covers the tuple of UNIQUE(path, realm_id)
 * with the NULL coalesced, so two global folders with one path collide. The
 * DDL around it is generated. No duplicate check precedes it: every existing
 * folder has a realm, where the unique key already holds.
 *
 * `down()` restores NOT NULL on `realm_id`. While a global folder exists, it
 * refuses before any statement runs.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class GlobalFolders1797595504463 implements MigrationInterface {
    name = 'GlobalFolders1797595504463';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\`
            ADD \`path_id\` varchar(255) NULL
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\`
            ADD \`path_id\` varchar(255) NULL
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\`
            ADD \`path_id\` varchar(255) NULL
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_paths\` DROP FOREIGN KEY \`FK_9eae1160d870608cd8d1c4223b6\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_60a34b0ceb101dfce9348d2e89\` ON \`auth_paths\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_paths\` CHANGE \`realm_id\` \`realm_id\` varchar(255) NULL
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_60a34b0ceb101dfce9348d2e89\` ON \`auth_paths\` (\`path\`, \`realm_id\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_5cd4491bc643a0cf9245f3a935\` ON \`auth_policies\` (\`path_id\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_f96acac3a6e0283e3264633f32\` ON \`auth_roles\` (\`path_id\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_6a2d1964916da9899400414d80\` ON \`auth_permissions\` (\`path_id\`)
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_paths\`
            ADD CONSTRAINT \`FK_9eae1160d870608cd8d1c4223b6\` FOREIGN KEY (\`realm_id\`) REFERENCES \`auth_realms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\`
            ADD CONSTRAINT \`FK_5cd4491bc643a0cf9245f3a9351\` FOREIGN KEY (\`path_id\`) REFERENCES \`auth_paths\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\`
            ADD CONSTRAINT \`FK_f96acac3a6e0283e3264633f321\` FOREIGN KEY (\`path_id\`) REFERENCES \`auth_paths\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\`
            ADD CONSTRAINT \`FK_6a2d1964916da9899400414d804\` FOREIGN KEY (\`path_id\`) REFERENCES \`auth_paths\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_auth_paths_global_path\` ON \`auth_paths\` (\`path\`, (COALESCE(\`realm_id\`, '')))
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // checked before any DDL: the restored NOT NULL would fail halfway
        const [row] = await queryRunner.query(`
            SELECT COUNT(*) AS \`count\`
            FROM \`auth_paths\`
            WHERE \`realm_id\` IS NULL
        `);

        if (Number(row.count) > 0) {
            throw new Error('Global folders exist. Delete them before reverting this migration.');
        }

        await queryRunner.query(`
            DROP INDEX \`IDX_auth_paths_global_path\` ON \`auth_paths\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\` DROP FOREIGN KEY \`FK_6a2d1964916da9899400414d804\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\` DROP FOREIGN KEY \`FK_f96acac3a6e0283e3264633f321\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\` DROP FOREIGN KEY \`FK_5cd4491bc643a0cf9245f3a9351\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_paths\` DROP FOREIGN KEY \`FK_9eae1160d870608cd8d1c4223b6\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_6a2d1964916da9899400414d80\` ON \`auth_permissions\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_f96acac3a6e0283e3264633f32\` ON \`auth_roles\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_5cd4491bc643a0cf9245f3a935\` ON \`auth_policies\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_60a34b0ceb101dfce9348d2e89\` ON \`auth_paths\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_paths\` CHANGE \`realm_id\` \`realm_id\` varchar(255) NOT NULL
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_60a34b0ceb101dfce9348d2e89\` ON \`auth_paths\` (\`path\`, \`realm_id\`)
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_paths\`
            ADD CONSTRAINT \`FK_9eae1160d870608cd8d1c4223b6\` FOREIGN KEY (\`realm_id\`) REFERENCES \`auth_realms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\` DROP COLUMN \`path_id\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\` DROP COLUMN \`path_id\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\` DROP COLUMN \`path_id\`
        `);
    }
}
