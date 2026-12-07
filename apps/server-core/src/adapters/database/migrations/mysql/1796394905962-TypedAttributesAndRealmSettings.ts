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
 * - Every attribute table gains `value_hash` and a `(kind, name, value_hash)`
 *   index: a filter on an attribute (`attributes.<key>`, `locale`) compares
 *   the hash, since `value` stays `text` of any length. The hash is SHA-256
 *   of the lowercased value, computed in node: the backfill below reads the
 *   rows in batches and hashes them in JavaScript, because the databases'
 *   `lower` disagrees with JavaScript's on some non-ASCII text. The
 *   identity-provider secrets (`clientSecret`, `password`) get no hash.
 * - `auth_realm_attributes`: the settings of a realm (#4004), one row per set
 *   property, shaped like the other attribute tables.
 */

import { createHash } from 'node:crypto';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BATCH_SIZE = 500;

const TABLES : { name: string, unhashed: string[] }[] = [
    { name: 'auth_user_attributes', unhashed: [] },
    { name: 'auth_role_attributes', unhashed: [] },
    { name: 'auth_policy_attributes', unhashed: [] },
    { name: 'auth_identity_provider_attributes', unhashed: ['clientSecret', 'password'] },
];

function hashValue(value: string) : string {
    return createHash('sha256').update(value.toLowerCase()).digest('hex');
}

async function backfillValueHashes(
    queryRunner: QueryRunner,
    quote: (name: string) => string,
    param: (index: number) => string,
) {
    for (const table of TABLES) {
        let last : string | undefined;

        while (true) {
            const rows : {
                id: string,
                name: string,
                value: string
            }[] = await queryRunner.query(
                `SELECT ${quote('id')}, ${quote('name')}, ${quote('value')} FROM ${quote(table.name)} ` +
                `WHERE ${quote('value')} IS NOT NULL${last ? ` AND ${quote('id')} > ${param(1)}` : ''} ` +
                `ORDER BY ${quote('id')} LIMIT ${BATCH_SIZE}`,
                last ? [last] : [],
            );

            // one statement per batch: `CASE id WHEN ? THEN ? ... END`
            const hashed = rows.filter((row) => !table.unhashed.includes(row.name));

            if (hashed.length > 0) {
                const parameters : string[] = [];
                const cases : string[] = [];

                for (const row of hashed) {
                    parameters.push(row.id, hashValue(row.value));
                    cases.push(`WHEN ${param(parameters.length - 1)} THEN ${param(parameters.length)}`);
                }

                const ids = hashed.map((row) => {
                    parameters.push(row.id);

                    return param(parameters.length);
                });

                await queryRunner.query(
                    `UPDATE ${quote(table.name)} SET ${quote('value_hash')} = CASE ${quote('id')} ${cases.join(' ')} END ` +
                    `WHERE ${quote('id')} IN (${ids.join(', ')})`,
                    parameters,
                );
            }

            if (rows.length < BATCH_SIZE) {
                break;
            }

            last = rows[rows.length - 1].id;
        }
    }
}

export class TypedAttributesAndRealmSettings1796394905962 implements MigrationInterface {
    name = 'TypedAttributesAndRealmSettings1796394905962';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX \`IDX_3a603f9d26dc5e2de355e6996f\` ON \`auth_policy_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_aabe997ae70f617cb5479ed8d8\` ON \`auth_role_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_b748c46e233d86287b63b49d09\` ON \`auth_user_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_994a26636cc20da801d5ef4ee4\` ON \`auth_identity_provider_attributes\`
        `);
        await queryRunner.query(`
            CREATE TABLE \`auth_realm_attributes\` (
                \`id\` varchar(36) NOT NULL,
                \`name\` varchar(255) NOT NULL,
                \`kind\` varchar(16) NOT NULL DEFAULT 'internal',
                \`value_type\` varchar(16) NOT NULL DEFAULT 'string',
                \`value\` text NULL,
                \`value_hash\` varchar(64) NULL,
                \`realm_id\` varchar(255) NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                INDEX \`IDX_a798707e6aa69dc0bdef7da5a9\` (\`realm_id\`),
                INDEX \`IDX_ce8b89ee851364772e41623be8\` (\`kind\`, \`name\`, \`value_hash\`),
                UNIQUE INDEX \`IDX_2c82b576a16f9bb1ff9023ef80\` (\`name\`, \`realm_id\`, \`kind\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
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
            ALTER TABLE \`auth_policy_attributes\`
            ADD \`value_hash\` varchar(64) NULL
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
            ALTER TABLE \`auth_role_attributes\`
            ADD \`value_hash\` varchar(64) NULL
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
            ALTER TABLE \`auth_user_attributes\`
            ADD \`value_hash\` varchar(64) NULL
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
            ALTER TABLE \`auth_identity_provider_attributes\`
            ADD \`value_hash\` varchar(64) NULL
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_9656fa000e1b7f5a09f1c59caa\` ON \`auth_policy_attributes\` (\`kind\`, \`name\`, \`value_hash\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_81e6f85943459800de6112b595\` ON \`auth_policy_attributes\` (\`name\`, \`policy_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_55b959d94b692df27db7bf3d68\` ON \`auth_role_attributes\` (\`kind\`, \`name\`, \`value_hash\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_aad13bb33c4dd0d5e78448c925\` ON \`auth_role_attributes\` (\`name\`, \`role_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_d05802489af029352083cba449\` ON \`auth_user_attributes\` (\`kind\`, \`name\`, \`value_hash\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_7b4a3b6ef6c4819d208e4c02be\` ON \`auth_user_attributes\` (\`name\`, \`user_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            CREATE INDEX \`IDX_388e52a6666ce489c8e5700914\` ON \`auth_identity_provider_attributes\` (\`kind\`, \`name\`, \`value_hash\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_639e600a2e748164bc98bfd790\` ON \`auth_identity_provider_attributes\` (\`name\`, \`provider_id\`, \`kind\`)
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_realm_attributes\`
            ADD CONSTRAINT \`FK_a798707e6aa69dc0bdef7da5a93\` FOREIGN KEY (\`realm_id\`) REFERENCES \`auth_realms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);

        await queryRunner.query(`
            UPDATE \`auth_user_attributes\` SET \`kind\` = 'internal' WHERE CAST(\`name\` AS BINARY) IN ('locale', 'colorMode')
        `);

        await backfillValueHashes(queryRunner, (name) => `\`${name}\``, () => '?');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DELETE FROM \`auth_user_attributes\` WHERE \`kind\` = 'custom' AND CAST(\`name\` AS BINARY) IN ('locale', 'colorMode')
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_realm_attributes\` DROP FOREIGN KEY \`FK_a798707e6aa69dc0bdef7da5a93\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_639e600a2e748164bc98bfd790\` ON \`auth_identity_provider_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_388e52a6666ce489c8e5700914\` ON \`auth_identity_provider_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_7b4a3b6ef6c4819d208e4c02be\` ON \`auth_user_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_d05802489af029352083cba449\` ON \`auth_user_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_aad13bb33c4dd0d5e78448c925\` ON \`auth_role_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_55b959d94b692df27db7bf3d68\` ON \`auth_role_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_81e6f85943459800de6112b595\` ON \`auth_policy_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_9656fa000e1b7f5a09f1c59caa\` ON \`auth_policy_attributes\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\` DROP COLUMN \`value_hash\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_identity_provider_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\` DROP COLUMN \`value_hash\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_user_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\` DROP COLUMN \`value_hash\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_role_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\` DROP COLUMN \`value_hash\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\` DROP COLUMN \`value_type\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_policy_attributes\` DROP COLUMN \`kind\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_2c82b576a16f9bb1ff9023ef80\` ON \`auth_realm_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_ce8b89ee851364772e41623be8\` ON \`auth_realm_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_a798707e6aa69dc0bdef7da5a9\` ON \`auth_realm_attributes\`
        `);
        await queryRunner.query(`
            DROP TABLE \`auth_realm_attributes\`
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_994a26636cc20da801d5ef4ee4\` ON \`auth_identity_provider_attributes\` (\`name\`, \`provider_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_b748c46e233d86287b63b49d09\` ON \`auth_user_attributes\` (\`name\`, \`user_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_aabe997ae70f617cb5479ed8d8\` ON \`auth_role_attributes\` (\`name\`, \`role_id\`)
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX \`IDX_3a603f9d26dc5e2de355e6996f\` ON \`auth_policy_attributes\` (\`name\`, \`policy_id\`)
        `);
    }
}
