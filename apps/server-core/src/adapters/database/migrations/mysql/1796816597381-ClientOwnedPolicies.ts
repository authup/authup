/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Client-owned policies: `auth_policies` gains `client_id` (cascade on client
 * delete) and its unique key widens from `(name, realm_id)` to
 * `(name, client_id, realm_id)`, as on permissions and roles (#3769).
 *
 * The expression index `IDX_auth_policies_global_name` (#3559, the one
 * hand-written statement, since an index over an expression cannot be
 * described in entity metadata) is recreated over the three-column tuple with
 * the nullable members coalesced, so a global or client-less row still
 * collides on its name. The DDL around it is generated.
 *
 * `down()` restores UNIQUE(name, realm_id). While two policies of a realm
 * (or two global ones) share a name, it refuses before any statement runs.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ClientOwnedPolicies1796816597381 implements MigrationInterface {
    name = 'ClientOwnedPolicies1796816597381';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX \`IDX_auth_policies_global_name\` ON \`auth_policies\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_f11361718b38c80f6ac7bfd070\` ON \`auth_policies\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\`
            ADD \`client_id\` varchar(255) NULL
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_587a7d471ff610bef2c8083bfe\` ON \`auth_policies\` (\`client_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_34e9cd948e1ab74f9321b58799\` ON \`auth_policies\` (\`name\`, \`client_id\`, \`realm_id\`)
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\`
            ADD CONSTRAINT \`FK_587a7d471ff610bef2c8083bfed\` FOREIGN KEY (\`client_id\`) REFERENCES \`auth_clients\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_auth_policies_global_name\` ON \`auth_policies\` (\`name\`, (COALESCE(\`client_id\`, '')), (COALESCE(\`realm_id\`, '')))
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // checked before any DDL: the restored UNIQUE(name, realm_id) would
        // fail halfway, after the client column is gone
        const duplicates = await queryRunner.query(`
            SELECT \`name\`, COALESCE(\`realm_id\`, '') AS \`realm\`, COUNT(*) AS \`count\`
            FROM \`auth_policies\`
            GROUP BY \`name\`, COALESCE(\`realm_id\`, '')
            HAVING COUNT(*) > 1
        `);

        if (duplicates.length > 0) {
            throw new Error(
                `Client-owned policies revert aborted: ${duplicates.length} (name, realm) group(s) of auth_policies hold more than one policy. ` +
                'Rename or remove the policies of each group until one per name and realm is left, then revert again.',
            );
        }

        await queryRunner.query(`
            DROP INDEX \`IDX_auth_policies_global_name\` ON \`auth_policies\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\` DROP FOREIGN KEY \`FK_587a7d471ff610bef2c8083bfed\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_34e9cd948e1ab74f9321b58799\` ON \`auth_policies\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_587a7d471ff610bef2c8083bfe\` ON \`auth_policies\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policies\` DROP COLUMN \`client_id\`
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_f11361718b38c80f6ac7bfd070\` ON \`auth_policies\` (\`name\`, \`realm_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_auth_policies_global_name\` ON \`auth_policies\` (\`name\`, (COALESCE(\`realm_id\`, '')))
        `);
    }
}
