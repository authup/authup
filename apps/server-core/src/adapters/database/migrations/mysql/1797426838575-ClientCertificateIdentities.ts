/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * `auth_client_certificate_identities`: the trust anchor and the exact
 * subject of a certificate a client is recognised by, unique per anchor.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ClientCertificateIdentities1797426838575 implements MigrationInterface {
    name = 'ClientCertificateIdentities1797426838575';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`auth_client_certificate_identities\` (
                \`id\` varchar(36) NOT NULL,
                \`subject\` varchar(500) NOT NULL,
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
                UNIQUE INDEX \`IDX_62bce02c3160a8faf1861ffabc\` (\`subject\`, \`trust_anchor_id\`),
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
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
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
            DROP INDEX \`IDX_62bce02c3160a8faf1861ffabc\` ON \`auth_client_certificate_identities\`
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
