/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The built-in policies carry snake_case names, like the built-in permissions,
 * roles and scopes (#3909). Renaming the rows keeps their ids, so the
 * permissions and grants bound to them keep their policy; provisioning alone
 * would create new rows and leave the old ones bound. A global name is unique,
 * so the row is the built-in policy even where an override cleared `built_in`.
 * Data only, no DDL.
 */

import type { MigrationInterface, QueryRunner } from 'typeorm';

const NAMES: [string, string][] = [
    ['system.permission-binding', 'system.permission_binding'],
    ['system.client-owned', 'system.client_owned'],
    ['system.client-names-self-manage', 'system.client_names_self_manage'],
    ['system.user-names-self-manage', 'system.user_names_self_manage'],
];

function buildQuery(from: string, to: string): string {
    return `
        UPDATE auth_policies
        SET name = '${to}'
        WHERE name = '${from}'
          AND realm_id IS NULL
          AND client_id IS NULL
    `;
}

export class SnakeCasePolicyNames1797532203521 implements MigrationInterface {
    name = 'SnakeCasePolicyNames1797532203521';

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const [from, to] of NAMES) {
            await queryRunner.query(buildQuery(from, to));
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const [from, to] of NAMES) {
            await queryRunner.query(buildQuery(to, from));
        }
    }
}
