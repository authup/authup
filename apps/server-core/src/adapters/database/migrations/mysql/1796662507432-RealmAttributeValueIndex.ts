/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Realm attribute value index.
 *
 * - The realm settings are filterable (`filter[registrationEnabled]`,
 *   #4032): an index over `(kind, name, value)` of `auth_realm_attributes`
 *   serves the lookup, as it does for the user and role attribute rows.
 */
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RealmAttributeValueIndex1796662507432 implements MigrationInterface {
    name = 'RealmAttributeValueIndex1796662507432';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE INDEX \`IDX_9ac3ba90c2afbb15aa549ece5f\` ON \`auth_realm_attributes\` (\`kind\`, \`name\`, \`value\`)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DROP INDEX \`IDX_9ac3ba90c2afbb15aa549ece5f\` ON \`auth_realm_attributes\`
        `);
    }
}
