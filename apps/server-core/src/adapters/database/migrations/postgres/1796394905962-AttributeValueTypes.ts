/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Attribute rows gain `kind` (`internal`: a property authup defines,
 * `custom`: operator data) and `value_type` (#4004, #3485). Every existing
 * row takes the type `legacy` by default: it reads as it always did and is
 * typed on its next write. The user rows `locale` / `colorMode` are the
 * user's properties. A downgrade drops a custom user row of either name,
 * which the old unique key cannot hold next to the property, and leaves
 * the values as they are: a string written after the upgrade is stored
 * unquoted, so the old version reads one that looks like `true` or `123`
 * as a boolean or number.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AttributeValueTypes1796394905962 implements MigrationInterface {
    name = 'AttributeValueTypes1796394905962';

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
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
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
