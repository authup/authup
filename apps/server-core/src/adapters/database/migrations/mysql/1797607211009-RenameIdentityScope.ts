/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The built-in `identity` scope becomes `profile`, its OpenID Connect name. The
 * row keeps its id, so a client bound to it stays bound. Where an operator
 * already created a global `profile` scope, the bindings move to that one; a
 * revert then names the merged scope `identity` and does not split it again.
 * Data only, no DDL.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

async function findId(queryRunner: QueryRunner, name: string): Promise<string | undefined> {
    const [row] = await queryRunner.query(`SELECT id FROM auth_scopes WHERE name = '${name}' AND realm_id IS NULL`);

    return row?.id;
}

async function rename(queryRunner: QueryRunner, from: string, to: string): Promise<void> {
    const source = await findId(queryRunner, from);

    if (!source) {
        return;
    }

    const target = await findId(queryRunner, to);

    if (!target) {
        await queryRunner.query(`UPDATE auth_scopes SET name = '${to}' WHERE id = '${source}'`);

        return;
    }

    // the nested select: mysql refuses to read the table it deletes from
    await queryRunner.query(`
        DELETE FROM auth_client_scopes
        WHERE scope_id = '${source}'
          AND client_id IN (
              SELECT client_id FROM (
                  SELECT client_id FROM auth_client_scopes WHERE scope_id = '${target}'
              ) bound
          )
    `);
    await queryRunner.query(`UPDATE auth_client_scopes SET scope_id = '${target}' WHERE scope_id = '${source}'`);
    await queryRunner.query(`DELETE FROM auth_scopes WHERE id = '${source}'`);
}

export class RenameIdentityScope1797607211009 implements MigrationInterface {
    name = 'RenameIdentityScope1797607211009';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await rename(queryRunner, 'identity', 'profile');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await rename(queryRunner, 'profile', 'identity');
    }
}
