/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Pending session revocations (#4207): `auth_session_revocations` holds a row
 * from the write that ends the sessions of a subject until they are all gone,
 * so a revocation that failed half way is retried.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SessionRevocations1798398104849 implements MigrationInterface {
    name = 'SessionRevocations1798398104849';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "auth_session_revocations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "sub" character varying(64) NOT NULL,
                "sub_kind" character varying(64) NOT NULL,
                "kept_session_id" uuid,
                "failed_session_ids" text,
                "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_56e778ffa842836eeb50672c876" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP TABLE "auth_session_revocations"
        `);
    }
}
