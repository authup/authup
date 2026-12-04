/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Attribute rows gain `kind` (`internal`: a property authup defines,
 * `custom`: operator data) and `value_type`, and `value` holds the
 * canonical text of its type: a string as is, a number or boolean as its
 * literal, anything else as JSON (#4004, #3485).
 *
 * Each row is typed by how it read before (destr), in SQL only, so no
 * later change of a helper can alter this migration. A row stored
 * `undefined` read as an absent attribute and is dropped. JSON-looking
 * text is typed `json` without a validity check: unreadable JSON decodes
 * to its text, as it read before. A quoted string with an escape stays
 * `json`, which decodes to the same unescaped string. `down()` JSON-quotes
 * every string again before the columns go, since a bare `true` or `123`
 * would otherwise read back as a boolean or a number.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES : [table: string, parent: string][] = [
    ['auth_identity_provider_attributes', 'provider_id'],
    ['auth_policy_attributes', 'policy_id'],
    ['auth_role_attributes', 'role_id'],
    ['auth_user_attributes', 'user_id'],
];

async function backfill(queryRunner: QueryRunner, table: string): Promise<void> {
    const target = `\`${table}\``;
    const pending = '`value_type` = \'string\'';

    await queryRunner.query(`DELETE FROM ${target} WHERE CAST(LOWER(TRIM(\`value\`)) AS BINARY) = 'undefined'`);
    await queryRunner.query(
        `UPDATE ${target} SET \`value_type\` = 'json', \`value\` = 'null' WHERE \`value\` IS NULL OR CAST(LOWER(TRIM(\`value\`)) AS BINARY) = 'null'`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET \`value_type\` = 'boolean', \`value\` = LOWER(TRIM(\`value\`)) ` +
        `WHERE ${pending} AND CAST(LOWER(TRIM(\`value\`)) AS BINARY) IN ('true', 'false')`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET \`value_type\` = 'number', \`value\` = TRIM(\`value\`) ` +
        `WHERE ${pending} AND TRIM(\`value\`) REGEXP '^-?(0|[1-9][0-9]{0,15})([.][0-9]{1,17})?([eE][+-]?[0-9]+)?$'`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET \`value_type\` = 'json' ` +
        `WHERE ${pending} AND (TRIM(\`value\`) LIKE '[%' OR TRIM(\`value\`) LIKE '{%')`,
    );
    // a lone quote opens and closes at once: it read as an empty string
    await queryRunner.query(`UPDATE ${target} SET \`value\` = '' WHERE ${pending} AND \`value\` = '"'`);
    await queryRunner.query(
        `UPDATE ${target} SET \`value_type\` = 'json' WHERE ${pending} AND \`value\` LIKE '"%"' AND LOCATE(CHAR(92), \`value\`) > 0`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET \`value\` = SUBSTRING(\`value\`, 2, CHAR_LENGTH(\`value\`) - 2) WHERE ${pending} AND \`value\` LIKE '"%"' AND LOCATE(CHAR(92), \`value\`) = 0`,
    );
}

/**
 * The legacy reading (destr) slices a quoted value without a backslash
 * verbatim, so such a string is only wrapped. One with a backslash goes
 * through JSON.parse and is escaped in full: the backslash and the quote,
 * then every control character as `\u00XX`. `CHAR()` spells every special
 * character, since a mysql literal reads `\` as an escape.
 */
function buildEscapedValue() : string {
    let expression = 'REPLACE(REPLACE(`value`, CHAR(92), CONCAT(CHAR(92), CHAR(92))), CHAR(34), CONCAT(CHAR(92), CHAR(34)))';

    for (let code = 0; code < 32; code++) {
        expression = `REPLACE(${expression}, CHAR(${code}), CONCAT(CHAR(92), 'u00${code.toString(16).padStart(2, '0')}'))`;
    }

    return expression;
}

async function requote(queryRunner: QueryRunner, table: string): Promise<void> {
    await queryRunner.query(
        `UPDATE \`${table}\` SET \`value\` = CONCAT(CHAR(34), \`value\`, CHAR(34)) ` +
        'WHERE `value_type` = \'string\' AND LOCATE(CHAR(92), `value`) = 0',
    );
    await queryRunner.query(
        `UPDATE \`${table}\` SET \`value\` = CONCAT(CHAR(34), ${buildEscapedValue()}, CHAR(34)) ` +
        'WHERE `value_type` = \'string\' AND LOCATE(CHAR(92), `value`) > 0',
    );
}

/**
 * A downgrade restores the unique key without the kind and quotes the
 * strings again. Both can fail half way, and mysql commits its DDL as it
 * goes, so every conflict is reported before anything changes.
 */
async function assertDowngradable(queryRunner: QueryRunner): Promise<void> {
    const issues : string[] = [];

    for (const [table, parent] of TABLES) {
        const rows: { name: string, parent: string }[] = await queryRunner.query(
            `SELECT \`name\`, \`${parent}\` AS \`parent\` FROM \`${table}\` ` +
            `GROUP BY \`name\`, \`${parent}\` HAVING COUNT(*) > 1 LIMIT 10`,
        );

        issues.push(...rows.map((row) => `${table}: ${row.parent} ${row.name} (an internal and a custom row)`));
    }

    // \`value\` is a TEXT column: a string the requote would grow past it
    // would fail (strict mode) or be cut (otherwise) after earlier tables
    // were already rewritten
    for (const [table, parent] of TABLES) {
        const rows: { name: string, parent: string }[] = await queryRunner.query(
            `SELECT \`name\`, \`${parent}\` AS \`parent\` FROM \`${table}\` WHERE \`value_type\` = 'string' AND ` +
            `LENGTH(IF(LOCATE(CHAR(92), \`value\`) > 0, ${buildEscapedValue()}, \`value\`)) + 2 > 65535 LIMIT 10`,
        );

        issues.push(...rows.map((row) => `${table}: ${row.parent} ${row.name} (too long to quote)`));
    }

    if (issues.length > 0) {
        throw new Error(`The attribute value types cannot be reverted; resolve these rows first: ${issues.join(', ')}.`);
    }
}

export class AttributeValueTypes1796387490328 implements MigrationInterface {
    name = 'AttributeValueTypes1796387490328';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX \`IDX_3a603f9d26dc5e2de355e6996f\` ON \`auth_policy_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_b748c46e233d86287b63b49d09\` ON \`auth_user_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_994a26636cc20da801d5ef4ee4\` ON \`auth_identity_provider_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_aabe997ae70f617cb5479ed8d8\` ON \`auth_role_attributes\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'internal'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'internal'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_81e6f85943459800de6112b595\` ON \`auth_policy_attributes\` (\`name\`, \`policy_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_7b4a3b6ef6c4819d208e4c02be\` ON \`auth_user_attributes\` (\`name\`, \`user_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_639e600a2e748164bc98bfd790\` ON \`auth_identity_provider_attributes\` (\`name\`, \`provider_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_aad13bb33c4dd0d5e78448c925\` ON \`auth_role_attributes\` (\`name\`, \`role_id\`, \`kind\`)
        `);

        await queryRunner.query(
            'UPDATE `auth_user_attributes` SET `kind` = \'internal\' WHERE CAST(`name` AS BINARY) IN (\'locale\', \'colorMode\')',
        );

        for (const [table] of TABLES) {
            await backfill(queryRunner, table);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await assertDowngradable(queryRunner);

        for (const [table] of TABLES) {
            await requote(queryRunner, table);
        }

        await queryRunner.query(`
            DROP INDEX \`IDX_aad13bb33c4dd0d5e78448c925\` ON \`auth_role_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_639e600a2e748164bc98bfd790\` ON \`auth_identity_provider_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_7b4a3b6ef6c4819d208e4c02be\` ON \`auth_user_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_81e6f85943459800de6112b595\` ON \`auth_policy_attributes\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_aabe997ae70f617cb5479ed8d8\` ON \`auth_role_attributes\` (\`name\`, \`role_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_994a26636cc20da801d5ef4ee4\` ON \`auth_identity_provider_attributes\` (\`name\`, \`provider_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_b748c46e233d86287b63b49d09\` ON \`auth_user_attributes\` (\`name\`, \`user_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_3a603f9d26dc5e2de355e6996f\` ON \`auth_policy_attributes\` (\`name\`, \`policy_id\`)
        `);
    }
}
