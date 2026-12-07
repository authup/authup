/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Typed attributes and realm settings.
 *
 * - Attribute rows gain `kind` (`internal`: a property authup defines,
 *   `custom`: operator data) and `value_type` (#4004, #3485). Every existing
 *   row takes the type `legacy` by default: it reads as it always did and is
 *   typed on its next write. The user rows `locale` / `colorMode` are the
 *   user's properties. A downgrade drops a custom user row of either name,
 *   which the old unique key cannot hold next to the property, and leaves
 *   the values as they are: a string written after the upgrade is stored
 *   unquoted, so the old version reads one that looks like `true` or `123`
 *   as a boolean or number.
 * - A filter on a custom attribute or a user preference (`attributes.<key>`,
 *   `locale`) reads the rows of one kind, name and value, so the user and role
 *   attribute tables gain a `(kind, name, value)` index. An index cannot hold
 *   a `text` column on mysql, and a B-tree entry is bounded on both dialects,
 *   so `value` narrows to 255 characters, the bound the attribute validator
 *   writes. The narrowing is hand-written: typeorm's `changeColumn` drops and
 *   re-adds a column whose type differs, so `migration generate` emits a
 *   `DROP COLUMN` that empties every value. The type changes in place
 *   instead. A row longer than 255 characters refuses the upgrade before any
 *   statement runs, rather than being truncated (mysql truncates outside
 *   strict mode): shorten or delete it first.
 * - `auth_realm_attributes`: the settings of a realm (#4004), one row per set
 *   property, shaped like the other attribute tables.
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

export class TypedAttributesAndRealmSettings1796394905962 implements MigrationInterface {
    name = 'TypedAttributesAndRealmSettings1796394905962';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await assertValuesFit(queryRunner, (name) => `"${name}"`);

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
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'legacy'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'legacy'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'internal'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'legacy'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD "kind" character varying(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD "value_type" character varying(16) NOT NULL DEFAULT 'legacy'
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
        await queryRunner.query(`
            UPDATE "auth_user_attributes" SET "kind" = 'internal' WHERE "name" IN ('locale', 'colorMode')
        `);

        await queryRunner.query('ALTER TABLE "auth_role_attributes" ALTER COLUMN "value" TYPE character varying(255)');
        await queryRunner.query('ALTER TABLE "auth_user_attributes" ALTER COLUMN "value" TYPE character varying(255)');
        await queryRunner.query(`
            CREATE INDEX "IDX_a65eff05ea908dd3d260feafea" ON "auth_role_attributes" ("kind", "name", "value")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_84a39e2c40ccc0b2be9c24d463" ON "auth_user_attributes" ("kind", "name", "value")
        `);

        await queryRunner.query(`
            CREATE TABLE "auth_realm_attributes" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(255) NOT NULL,
                "kind" character varying(16) NOT NULL DEFAULT 'internal',
                "value_type" character varying(16) NOT NULL DEFAULT 'string',
                "value" character varying(255),
                "realm_id" uuid NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_2c82b576a16f9bb1ff9023ef806" UNIQUE ("name", "realm_id", "kind"),
                CONSTRAINT "PK_804db0785e463924d7701935557" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_a798707e6aa69dc0bdef7da5a9" ON "auth_realm_attributes" ("realm_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_realm_attributes"
            ADD CONSTRAINT "FK_a798707e6aa69dc0bdef7da5a93" FOREIGN KEY ("realm_id") REFERENCES "auth_realms"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "auth_realm_attributes" DROP CONSTRAINT "FK_a798707e6aa69dc0bdef7da5a93"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_a798707e6aa69dc0bdef7da5a9"
        `);
        await queryRunner.query(`
            DROP TABLE "auth_realm_attributes"
        `);

        await queryRunner.query(`
            DROP INDEX "IDX_84a39e2c40ccc0b2be9c24d463"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_a65eff05ea908dd3d260feafea"
        `);
        await queryRunner.query('ALTER TABLE "auth_user_attributes" ALTER COLUMN "value" TYPE text');
        await queryRunner.query('ALTER TABLE "auth_role_attributes" ALTER COLUMN "value" TYPE text');

        await queryRunner.query(`
            DELETE FROM "auth_user_attributes" WHERE "kind" = 'custom' AND "name" IN ('locale', 'colorMode')
        `);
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
