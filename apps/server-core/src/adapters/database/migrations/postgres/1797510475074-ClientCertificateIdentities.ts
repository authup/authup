/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * `auth_client_certificate_identities`: the trust anchor and the subject, DNS
 * name or URI of a certificate a client is recognised by, unique per anchor.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ClientCertificateIdentities1797510475074 implements MigrationInterface {
    name = 'ClientCertificateIdentities1797510475074';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "auth_client_certificate_identities" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "type" character varying(32) NOT NULL,
                "value" character varying(480) NOT NULL,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                "trust_anchor_id" uuid NOT NULL,
                "client_id" uuid NOT NULL,
                "realm_id" uuid NOT NULL,
                CONSTRAINT "UQ_811177380362b085d369b438f39" UNIQUE ("value", "type", "trust_anchor_id"),
                CONSTRAINT "PK_9274268076fa399d7ab207c4a57" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_08f265b33935b7fc21a1c3ba0a" ON "auth_client_certificate_identities" ("created_at")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_6b16d284bc470dacff32bb18c5" ON "auth_client_certificate_identities" ("updated_at")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_9ee1776b293c6c6a29e0deb773" ON "auth_client_certificate_identities" ("trust_anchor_id")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_abe4fdc10883b333602b9c5bcd" ON "auth_client_certificate_identities" ("client_id")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_ddb0fd347e15d7169ee00611d0" ON "auth_client_certificate_identities" ("realm_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_client_certificate_identities"
            ADD CONSTRAINT "FK_9ee1776b293c6c6a29e0deb773c" FOREIGN KEY ("trust_anchor_id") REFERENCES "auth_trust_anchors"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_client_certificate_identities"
            ADD CONSTRAINT "FK_abe4fdc10883b333602b9c5bcdc" FOREIGN KEY ("client_id") REFERENCES "auth_clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_client_certificate_identities"
            ADD CONSTRAINT "FK_ddb0fd347e15d7169ee00611d03" FOREIGN KEY ("realm_id") REFERENCES "auth_realms"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "auth_client_certificate_identities" DROP CONSTRAINT "FK_ddb0fd347e15d7169ee00611d03"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_client_certificate_identities" DROP CONSTRAINT "FK_abe4fdc10883b333602b9c5bcdc"
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_client_certificate_identities" DROP CONSTRAINT "FK_9ee1776b293c6c6a29e0deb773c"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_ddb0fd347e15d7169ee00611d0"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_abe4fdc10883b333602b9c5bcd"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_9ee1776b293c6c6a29e0deb773"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_6b16d284bc470dacff32bb18c5"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_08f265b33935b7fc21a1c3ba0a"
        `);
        await queryRunner.query(`
            DROP TABLE "auth_client_certificate_identities"
        `);
    }
}
