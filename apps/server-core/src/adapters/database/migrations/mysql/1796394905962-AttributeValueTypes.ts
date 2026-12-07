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
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'legacy'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'legacy'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'internal'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'legacy'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\`
            ADD \`kind\` varchar(16) NOT NULL DEFAULT 'custom'
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\`
            ADD \`value_type\` varchar(16) NOT NULL DEFAULT 'legacy'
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
        await queryRunner.query(`
            UPDATE \`auth_user_attributes\` SET \`kind\` = 'internal' WHERE CAST(\`name\` AS BINARY) IN ('locale', 'colorMode')
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DELETE FROM \`auth_user_attributes\` WHERE \`kind\` = 'custom' AND CAST(\`name\` AS BINARY) IN ('locale', 'colorMode')
        `);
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
