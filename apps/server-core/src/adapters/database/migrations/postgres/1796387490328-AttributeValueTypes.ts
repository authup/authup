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
    const target = `"${table}"`;
    const pending = '"value_type" = \'string\'';

    await queryRunner.query(`DELETE FROM ${target} WHERE LOWER(TRIM("value")) = 'undefined'`);
    await queryRunner.query(
        `UPDATE ${target} SET "value_type" = 'json', "value" = 'null' WHERE "value" IS NULL OR LOWER(TRIM("value")) = 'null'`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET "value_type" = 'boolean', "value" = LOWER(TRIM("value")) ` +
        `WHERE ${pending} AND LOWER(TRIM("value")) IN ('true', 'false')`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET "value_type" = 'number', "value" = TRIM("value") ` +
        `WHERE ${pending} AND TRIM("value") ~ '^-?(0|[1-9][0-9]{0,15})([.][0-9]{1,17})?([eE][+-]?[0-9]+)?$'`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET "value_type" = 'json' ` +
        `WHERE ${pending} AND (TRIM("value") LIKE '[%' OR TRIM("value") LIKE '{%')`,
    );
    // a lone quote opens and closes at once: it read as an empty string
    await queryRunner.query(`UPDATE ${target} SET "value" = '' WHERE ${pending} AND "value" = '"'`);
    await queryRunner.query(
        `UPDATE ${target} SET "value_type" = 'json' WHERE ${pending} AND "value" LIKE '"%"' AND POSITION(chr(92) IN "value") > 0`,
    );
    await queryRunner.query(
        `UPDATE ${target} SET "value" = SUBSTRING("value" FROM 2 FOR LENGTH("value") - 2) WHERE ${pending} AND "value" LIKE '"%"' AND POSITION(chr(92) IN "value") = 0`,
    );
}

/**
 * The legacy reading (destr) slices a quoted value without a backslash
 * verbatim, so such a string is only wrapped. One with a backslash goes
 * through JSON.parse and is escaped in full: the backslash and the quote,
 * then every control character as `\u00XX` (text holds no U+0000).
 */
function buildEscapedValue() : string {
    let expression = 'REPLACE(REPLACE("value", chr(92), chr(92) || chr(92)), chr(34), chr(92) || chr(34))';

    for (let code = 1; code < 32; code++) {
        expression = `REPLACE(${expression}, chr(${code}), '\\u00${code.toString(16).padStart(2, '0')}')`;
    }

    return expression;
}

async function requote(queryRunner: QueryRunner, table: string): Promise<void> {
    await queryRunner.query(
        `UPDATE "${table}" SET "value" = chr(34) || "value" || chr(34) ` +
        'WHERE "value_type" = \'string\' AND POSITION(chr(92) IN "value") = 0',
    );
    await queryRunner.query(
        `UPDATE "${table}" SET "value" = chr(34) || ${buildEscapedValue()} || chr(34) ` +
        'WHERE "value_type" = \'string\' AND POSITION(chr(92) IN "value") > 0',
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
            `SELECT "name", "${parent}" AS "parent" FROM "${table}" ` +
            `GROUP BY "name", "${parent}" HAVING COUNT(*) > 1 LIMIT 10`,
        );

        issues.push(...rows.map((row) => `${table}: ${row.parent} ${row.name} (an internal and a custom row)`));
    }

    if (issues.length > 0) {
        throw new Error(`The attribute value types cannot be reverted; resolve these rows first: ${issues.join(', ')}.`);
    }
}

export class AttributeValueTypes1796387490328 implements MigrationInterface {
    name = 'AttributeValueTypes1796387490328';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP CONSTRAINT "UQ_3a603f9d26dc5e2de355e6996fe"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP CONSTRAINT "UQ_b748c46e233d86287b63b49d09f"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP CONSTRAINT "UQ_994a26636cc20da801d5ef4ee40"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP CONSTRAINT "UQ_aabe997ae70f617cb5479ed8d87"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'internal'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'internal'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'string'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes"
            ADD CONSTRAINT "UQ_81e6f85943459800de6112b595d" UNIQUE ("name", "policy_id", "kind")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes"
            ADD CONSTRAINT "UQ_7b4a3b6ef6c4819d208e4c02be4" UNIQUE ("name", "user_id", "kind")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes"
            ADD CONSTRAINT "UQ_639e600a2e748164bc98bfd7901" UNIQUE ("name", "provider_id", "kind")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD CONSTRAINT "UQ_aad13bb33c4dd0d5e78448c9252" UNIQUE ("name", "role_id", "kind")
        `);

        await queryRunner.query(
            'UPDATE "auth_user_attributes" SET "kind" = \'internal\' WHERE "name" IN (\'locale\', \'colorMode\')',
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
            ALTER TABLE "auth_role_attributes" DROP CONSTRAINT "UQ_aad13bb33c4dd0d5e78448c9252"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP CONSTRAINT "UQ_639e600a2e748164bc98bfd7901"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP CONSTRAINT "UQ_7b4a3b6ef6c4819d208e4c02be4"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP CONSTRAINT "UQ_81e6f85943459800de6112b595d"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD CONSTRAINT "UQ_aabe997ae70f617cb5479ed8d87" UNIQUE ("name", "role_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes"
            ADD CONSTRAINT "UQ_994a26636cc20da801d5ef4ee40" UNIQUE ("name", "provider_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes"
            ADD CONSTRAINT "UQ_b748c46e233d86287b63b49d09f" UNIQUE ("name", "user_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes"
            ADD CONSTRAINT "UQ_3a603f9d26dc5e2de355e6996fe" UNIQUE ("name", "policy_id")
        `);
    }
}
