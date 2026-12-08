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
 *   user's properties. A downgrade drops a custom user row the old unique
 *   key cannot hold next to a property (by its collation, so `Locale` next
 *   to `locale` on a case-insensitive mysql), and leaves
 *   the values as they are: a string written after the upgrade is stored
 *   unquoted, so the old version reads one that looks like `true` or `123`
 *   as a boolean or number.
 * - Every attribute table gains `value_hash` and a `(kind, name, value_hash)`
 *   index: a filter on an attribute (`attributes.<key>`, `locale`) compares
 *   the hash, since an index cannot hold `value` (`text`). The hash is computed
 *   in node on write, so an existing row gets it on its next write and is
 *   not matched by a filter until then.
 * - `auth_realm_attributes`: the settings of a realm (#4004), one row per set
 *   property, shaped like the other attribute tables.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class TypedAttributesAndRealmSettings1796394905962 implements MigrationInterface {
    name = 'TypedAttributesAndRealmSettings1796394905962';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP CONSTRAINT "UQ_3a603f9d26dc5e2de355e6996fe"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP CONSTRAINT "UQ_aabe997ae70f617cb5479ed8d87"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP CONSTRAINT "UQ_b748c46e233d86287b63b49d09f"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP CONSTRAINT "UQ_994a26636cc20da801d5ef4ee40"
        `);
        await queryRunner.query(`
            CREATE TABLE "auth_realm_attributes" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(255) NOT NULL,
                "kind" character varying(16) NOT NULL DEFAULT 'internal',
                "value_type" character varying(16) NOT NULL DEFAULT 'string',
                "value" text,
                "value_hash" character varying(64),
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
            CREATE INDEX "IDX_ce8b89ee851364772e41623be8" ON "auth_realm_attributes" ("kind", "name", "value_hash")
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
            ALTER TABLE "auth_policy_attributes"
            ADD "value_hash" character varying(64)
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
            ALTER TABLE "auth_role_attributes"
            ADD "value_hash" character varying(64)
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
            ALTER TABLE "auth_user_attributes"
            ADD "value_hash" character varying(64)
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
            ALTER TABLE "auth_identity_provider_attributes"
            ADD "value_hash" character varying(64)
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_9656fa000e1b7f5a09f1c59caa" ON "auth_policy_attributes" ("kind", "name", "value_hash")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_55b959d94b692df27db7bf3d68" ON "auth_role_attributes" ("kind", "name", "value_hash")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_d05802489af029352083cba449" ON "auth_user_attributes" ("kind", "name", "value_hash")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_388e52a6666ce489c8e5700914" ON "auth_identity_provider_attributes" ("kind", "name", "value_hash")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes"
            ADD CONSTRAINT "UQ_81e6f85943459800de6112b595d" UNIQUE ("name", "policy_id", "kind")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes"
            ADD CONSTRAINT "UQ_aad13bb33c4dd0d5e78448c9252" UNIQUE ("name", "role_id", "kind")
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
            ALTER TABLE "auth_realm_attributes"
            ADD CONSTRAINT "FK_a798707e6aa69dc0bdef7da5a93" FOREIGN KEY ("realm_id") REFERENCES "auth_realms"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);

        await queryRunner.query(`
            UPDATE "auth_user_attributes" SET "kind" = 'internal' WHERE "name" IN ('locale', 'colorMode')
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DELETE FROM "auth_user_attributes" "custom"
            USING "auth_user_attributes" "internal"
            WHERE "custom"."kind" = 'custom' AND "internal"."kind" = 'internal'
                AND "internal"."user_id" = "custom"."user_id" AND "internal"."name" = "custom"."name"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_realm_attributes" DROP CONSTRAINT "FK_a798707e6aa69dc0bdef7da5a93"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP CONSTRAINT "UQ_639e600a2e748164bc98bfd7901"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP CONSTRAINT "UQ_7b4a3b6ef6c4819d208e4c02be4"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP CONSTRAINT "UQ_aad13bb33c4dd0d5e78448c9252"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP CONSTRAINT "UQ_81e6f85943459800de6112b595d"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_388e52a6666ce489c8e5700914"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_d05802489af029352083cba449"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_55b959d94b692df27db7bf3d68"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_9656fa000e1b7f5a09f1c59caa"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP COLUMN "value_hash"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_identity_provider_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP COLUMN "value_hash"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_user_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP COLUMN "value_hash"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_role_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP COLUMN "value_hash"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP COLUMN "value_type"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes" DROP COLUMN "kind"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_ce8b89ee851364772e41623be8"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_a798707e6aa69dc0bdef7da5a9"
        `);
        await queryRunner.query(`
            DROP TABLE "auth_realm_attributes"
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
            ALTER TABLE "auth_role_attributes"
            ADD CONSTRAINT "UQ_aabe997ae70f617cb5479ed8d87" UNIQUE ("name", "role_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_policy_attributes"
            ADD CONSTRAINT "UQ_3a603f9d26dc5e2de355e6996fe" UNIQUE ("name", "policy_id")
        `);
    }
}
