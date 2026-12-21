/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The schema and data changes of v1.0.0-beta.81.
 *
 * - `auth_client_certificate_identities`: the trust anchor and the subject, DNS
 *   name or URI of a certificate a client is recognised by.
 * - Global folders: `auth_paths.realm_id` becomes nullable (NULL = global), and
 *   `auth_roles`, `auth_permissions` and `auth_policies` gain a `path_id`. The
 *   expression index `IDX_auth_paths_global_path` (#3559) is the one
 *   hand-written DDL statement; `down()` refuses while a global folder exists.
 * - The built-in policies get snake_case names (#3909). The rows keep their
 *   ids, so permissions and grants keep their policy. A global policy that
 *   holds such a name already is renamed to `<name>_replaced`.
 * - The built-in `identity` scope becomes `profile`. Where a global `profile`
 *   scope exists already, the client bindings move to it.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

const POLICY_NAMES: [string, string][] = [
    ['system.permission-binding', 'system.permission_binding'],
    ['system.client-owned', 'system.client_owned'],
    ['system.client-names-self-manage', 'system.client_names_self_manage'],
    ['system.user-names-self-manage', 'system.user_names_self_manage'],
];

// A global policy already carrying the target name keeps its bindings and
// moves aside, so the built-in policy takes the name and is bound nowhere new.
async function renamePolicy(queryRunner: QueryRunner, from: string, to: string): Promise<void> {
    const global = 'realm_id IS NULL AND client_id IS NULL';

    const [source] = await queryRunner.query(`SELECT id FROM auth_policies WHERE name = '${from}' AND ${global}`);

    if (!source) {
        return;
    }

    await queryRunner.query(`UPDATE auth_policies SET name = '${to}_replaced' WHERE name = '${to}' AND ${global}`);
    await queryRunner.query(`UPDATE auth_policies SET name = '${to}' WHERE id = '${source.id}'`);
}

async function renameScope(queryRunner: QueryRunner, from: string, to: string): Promise<void> {
    const find = (name: string) => queryRunner.query(`SELECT id FROM auth_scopes WHERE name = '${name}' AND realm_id IS NULL`);

    const [source] = await find(from);
    const [target] = await find(to);

    if (!source) {
        return;
    }

    if (!target) {
        await queryRunner.query(`UPDATE auth_scopes SET name = '${to}' WHERE id = '${source.id}'`);

        return;
    }

    // the nested select: mysql refuses to read the table it deletes from
    await queryRunner.query(`
        DELETE FROM auth_client_scopes
        WHERE scope_id = '${source.id}'
          AND client_id IN (
              SELECT client_id FROM (
                  SELECT client_id FROM auth_client_scopes WHERE scope_id = '${target.id}'
              ) bound
          )
    `);
    await queryRunner.query(`UPDATE auth_client_scopes SET scope_id = '${target.id}' WHERE scope_id = '${source.id}'`);
    await queryRunner.query(`DELETE FROM auth_scopes WHERE id = '${source.id}'`);
}

export class ClientCertificatesGlobalFoldersAndRenames1797510475074 implements MigrationInterface {
    name = 'ClientCertificatesGlobalFoldersAndRenames1797510475074';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // The renames run first: mysql commits every DDL statement, so one that
        // failed after them could not be run again.
        for (const [from, to] of POLICY_NAMES) {
            await renamePolicy(queryRunner, from, to);
        }

        await renameScope(queryRunner, 'identity', 'profile');

        await queryRunner.query(`
            CREATE TABLE \`auth_client_certificate_identities\` (
                \`id\` varchar(36) NOT NULL,
                \`type\` varchar(32) NOT NULL,
                \`value\` varchar(480) NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`trust_anchor_id\` varchar(255) NOT NULL,
                \`client_id\` varchar(255) NOT NULL,
                \`realm_id\` varchar(255) NOT NULL,
                INDEX \`IDX_08f265b33935b7fc21a1c3ba0a\` (\`created_at\`),
                INDEX \`IDX_6b16d284bc470dacff32bb18c5\` (\`updated_at\`),
                INDEX \`IDX_9ee1776b293c6c6a29e0deb773\` (\`trust_anchor_id\`),
                INDEX \`IDX_abe4fdc10883b333602b9c5bcd\` (\`client_id\`),
                INDEX \`IDX_ddb0fd347e15d7169ee00611d0\` (\`realm_id\`),
                UNIQUE INDEX \`IDX_811177380362b085d369b438f3\` (\`value\`, \`type\`, \`trust_anchor_id\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_certificate_identities\`
            ADD CONSTRAINT \`FK_9ee1776b293c6c6a29e0deb773c\` FOREIGN KEY (\`trust_anchor_id\`) REFERENCES \`auth_trust_anchors\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_certificate_identities\`
            ADD CONSTRAINT \`FK_abe4fdc10883b333602b9c5bcdc\` FOREIGN KEY (\`client_id\`) REFERENCES \`auth_clients\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_certificate_identities\`
            ADD CONSTRAINT \`FK_ddb0fd347e15d7169ee00611d03\` FOREIGN KEY (\`realm_id\`) REFERENCES \`auth_realms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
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
        // checked before any statement: the restored NOT NULL would fail halfway
        const [row] = await queryRunner.query(`
            SELECT COUNT(*) AS \`count\`
            FROM \`auth_paths\`
            WHERE \`realm_id\` IS NULL
        `);

        if (Number(row.count) > 0) {
            throw new Error('Global folders exist. Delete them before reverting this migration.');
        }

        await renameScope(queryRunner, 'profile', 'identity');

        for (const [from, to] of POLICY_NAMES) {
            await renamePolicy(queryRunner, to, from);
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
        await queryRunner.query(`
            ALTER TABLE \`auth_client_certificate_identities\` DROP FOREIGN KEY \`FK_ddb0fd347e15d7169ee00611d03\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_certificate_identities\` DROP FOREIGN KEY \`FK_abe4fdc10883b333602b9c5bcdc\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_client_certificate_identities\` DROP FOREIGN KEY \`FK_9ee1776b293c6c6a29e0deb773c\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_811177380362b085d369b438f3\` ON \`auth_client_certificate_identities\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_ddb0fd347e15d7169ee00611d0\` ON \`auth_client_certificate_identities\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_abe4fdc10883b333602b9c5bcd\` ON \`auth_client_certificate_identities\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_9ee1776b293c6c6a29e0deb773\` ON \`auth_client_certificate_identities\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_6b16d284bc470dacff32bb18c5\` ON \`auth_client_certificate_identities\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_08f265b33935b7fc21a1c3ba0a\` ON \`auth_client_certificate_identities\`
        `);
        await queryRunner.query(`
            DROP TABLE \`auth_client_certificate_identities\`
        `);
    }
}
