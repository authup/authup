/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * A policy still referenced can no longer be deleted out from under its
 * users: the narrowing policy of a role, user or client permission grant and
 * a client's access policy are `ON DELETE RESTRICT` instead of `SET NULL`,
 * which silently widened the grant or opened the client. The roles and
 * permissions a client owns are `ON DELETE CASCADE` instead of `SET NULL`,
 * which turned them into unowned definitions.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PolicyRestrictAndClientOwnerCascade1796385547331 implements MigrationInterface {
    name = 'PolicyRestrictAndClientOwnerCascade1796385547331';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`auth_clients\` DROP FOREIGN KEY \`FK_7e7bca0ba30295b43b02a690511\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\` DROP FOREIGN KEY \`FK_8f460e65af897b9b049f582ad0e\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\` DROP FOREIGN KEY \`FK_0d8fb586aa4d177206142bd4ed5\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_permissions\` DROP FOREIGN KEY \`FK_d677e1082c27aae4ede40db0e97\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_permissions\` DROP FOREIGN KEY \`FK_cfa1834ece97297955f4a9539ad\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_permissions\` DROP FOREIGN KEY \`FK_f15efcb7151cdd0d54ebafdd7fa\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_clients\`
            ADD CONSTRAINT \`FK_7e7bca0ba30295b43b02a690511\` FOREIGN KEY (\`access_policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\`
            ADD CONSTRAINT \`FK_8f460e65af897b9b049f582ad0e\` FOREIGN KEY (\`client_id\`) REFERENCES \`auth_clients\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\`
            ADD CONSTRAINT \`FK_0d8fb586aa4d177206142bd4ed5\` FOREIGN KEY (\`client_id\`) REFERENCES \`auth_clients\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_permissions\`
            ADD CONSTRAINT \`FK_d677e1082c27aae4ede40db0e97\` FOREIGN KEY (\`policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_permissions\`
            ADD CONSTRAINT \`FK_cfa1834ece97297955f4a9539ad\` FOREIGN KEY (\`policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_permissions\`
            ADD CONSTRAINT \`FK_f15efcb7151cdd0d54ebafdd7fa\` FOREIGN KEY (\`policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`auth_user_permissions\` DROP FOREIGN KEY \`FK_f15efcb7151cdd0d54ebafdd7fa\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_permissions\` DROP FOREIGN KEY \`FK_cfa1834ece97297955f4a9539ad\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_permissions\` DROP FOREIGN KEY \`FK_d677e1082c27aae4ede40db0e97\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\` DROP FOREIGN KEY \`FK_0d8fb586aa4d177206142bd4ed5\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\` DROP FOREIGN KEY \`FK_8f460e65af897b9b049f582ad0e\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_clients\` DROP FOREIGN KEY \`FK_7e7bca0ba30295b43b02a690511\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_permissions\`
            ADD CONSTRAINT \`FK_f15efcb7151cdd0d54ebafdd7fa\` FOREIGN KEY (\`policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_permissions\`
            ADD CONSTRAINT \`FK_cfa1834ece97297955f4a9539ad\` FOREIGN KEY (\`policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_permissions\`
            ADD CONSTRAINT \`FK_d677e1082c27aae4ede40db0e97\` FOREIGN KEY (\`policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_permissions\`
            ADD CONSTRAINT \`FK_0d8fb586aa4d177206142bd4ed5\` FOREIGN KEY (\`client_id\`) REFERENCES \`auth_clients\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_roles\`
            ADD CONSTRAINT \`FK_8f460e65af897b9b049f582ad0e\` FOREIGN KEY (\`client_id\`) REFERENCES \`auth_clients\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_clients\`
            ADD CONSTRAINT \`FK_7e7bca0ba30295b43b02a690511\` FOREIGN KEY (\`access_policy_id\`) REFERENCES \`auth_policies\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    }
}
