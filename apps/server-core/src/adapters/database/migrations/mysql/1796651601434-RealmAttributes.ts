/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * `auth_realm_attributes`: the settings of a realm (#4004), one row per set
 * property, shaped like the other attribute tables.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RealmAttributes1796651601434 implements MigrationInterface {
    name = 'RealmAttributes1796651601434';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`auth_realm_attributes\` (
                \`id\` varchar(36) NOT NULL,
                \`name\` varchar(255) NOT NULL,
                \`kind\` varchar(16) NOT NULL DEFAULT 'internal',
                \`value_type\` varchar(16) NOT NULL DEFAULT 'string',
                \`value\` varchar(255) NULL,
                \`realm_id\` varchar(255) NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                INDEX \`IDX_a798707e6aa69dc0bdef7da5a9\` (\`realm_id\`),
                UNIQUE INDEX \`IDX_2c82b576a16f9bb1ff9023ef80\` (\`name\`, \`realm_id\`, \`kind\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`auth_realm_attributes\`
            ADD CONSTRAINT \`FK_a798707e6aa69dc0bdef7da5a93\` FOREIGN KEY (\`realm_id\`) REFERENCES \`auth_realms\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`auth_realm_attributes\` DROP FOREIGN KEY \`FK_a798707e6aa69dc0bdef7da5a93\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_2c82b576a16f9bb1ff9023ef80\` ON \`auth_realm_attributes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_a798707e6aa69dc0bdef7da5a9\` ON \`auth_realm_attributes\`
        `);
        await queryRunner.query(`
            DROP TABLE \`auth_realm_attributes\`
        `);
    }
}
