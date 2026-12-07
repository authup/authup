/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * A filter on a custom attribute or a user preference (`attributes.<key>`,
 * `locale`) reads the rows of one kind, name and value, so the user and role
 * attribute tables gain a `(kind, name, value)` index (#4004, #3485). An
 * index cannot hold a `text` column on mysql, and a B-tree entry is bounded
 * on both dialects, so `value` narrows to 255 characters, the bound the
 * attribute validator writes.
 *
 * The narrowing is hand-written: typeorm's `changeColumn` drops and re-adds
 * a column whose type differs, so `migration generate` emits a `DROP COLUMN`
 * that empties every value. The type changes in place instead. A row longer
 * than 255 characters refuses the upgrade rather than being truncated (mysql
 * truncates outside strict mode): shorten or delete it first. The index
 * statements are generated.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['auth_user_attributes', 'auth_role_attributes'];

async function assertValuesFit(queryRunner: QueryRunner, quote: (name: string) => string) {
    for (const table of TABLES) {
        const [row] = await queryRunner.query(
            `SELECT COUNT(*) AS ${quote('count')} FROM ${quote(table)} WHERE CHAR_LENGTH(${quote('value')}) > 255`,
        );

        if (Number(row.count) > 0) {
            throw new Error(
                `${table} holds ${row.count} value(s) longer than 255 characters: shorten or delete them before upgrading.`,
            );
        }
    }
}

export class AttributeValueIndex1796645535364 implements MigrationInterface {
    name = 'AttributeValueIndex1796645535364';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await assertValuesFit(queryRunner, (name) => `\`${name}\``);

        await queryRunner.query('ALTER TABLE `auth_role_attributes` MODIFY COLUMN `value` varchar(255) NULL');
        await queryRunner.query('ALTER TABLE `auth_user_attributes` MODIFY COLUMN `value` varchar(255) NULL');
        await queryRunner.query(`
            CREATE INDEX \`IDX_a65eff05ea908dd3d260feafea\` ON \`auth_role_attributes\` (\`kind\`, \`name\`, \`value\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_84a39e2c40ccc0b2be9c24d463\` ON \`auth_user_attributes\` (\`kind\`, \`name\`, \`value\`)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX \`IDX_84a39e2c40ccc0b2be9c24d463\` ON \`auth_user_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_a65eff05ea908dd3d260feafea\` ON \`auth_role_attributes\`
        `);
        await queryRunner.query('ALTER TABLE `auth_user_attributes` MODIFY COLUMN `value` text NULL');
        await queryRunner.query('ALTER TABLE `auth_role_attributes` MODIFY COLUMN `value` text NULL');
    }
}
