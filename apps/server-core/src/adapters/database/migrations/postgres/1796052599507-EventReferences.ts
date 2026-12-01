/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * `auth_event_references`: one row per entity an audit event touches, so an
 * event is found from each of them. Rows go with their event.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class EventReferences1796052599507 implements MigrationInterface {
    name = 'EventReferences1796052599507';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "auth_event_references" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "event_id" uuid NOT NULL,
                "ref_type" character varying(64) NOT NULL,
                "ref_id" character varying(64) NOT NULL,
                CONSTRAINT "UQ_3be51fd37d8d261a110c94ad03c" UNIQUE ("event_id", "ref_type", "ref_id"),
                CONSTRAINT "PK_63a0008527a4964f7552dd88b9d" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_3f74659a146527708556f50744" ON "auth_event_references" ("ref_id", "ref_type")
        `);
        await queryRunner.query(`
            ALTER TABLE "auth_event_references"
            ADD CONSTRAINT "FK_212f7deafc36ffcf2e4deffdf0e" FOREIGN KEY ("event_id") REFERENCES "auth_events"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "auth_event_references" DROP CONSTRAINT "FK_212f7deafc36ffcf2e4deffdf0e"
        `);
        await queryRunner.query(`
            DROP INDEX "IDX_3f74659a146527708556f50744"
        `);
        await queryRunner.query(`
            DROP TABLE "auth_event_references"
        `);
    }
}
