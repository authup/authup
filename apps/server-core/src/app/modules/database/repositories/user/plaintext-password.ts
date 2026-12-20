/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { DataSource } from 'typeorm';
import { UserEntity } from '../../../../../adapters/database/domains/index.ts';
import { UserCredentialsService } from '../../../../../core/index.ts';

const PLAINTEXT_PASSWORD_CHUNK_SIZE = 500;

/**
 * Hash every password an older release provisioned in plaintext.
 *
 * Each row is updated on its own and only while it still holds the value
 * read, so a password changed meanwhile, or hashed by a second replica, is
 * never overwritten. No subscriber runs: the password stays the same one,
 * so there is no change to publish or audit.
 *
 * @return the number of passwords hashed
 */
export async function hashPlaintextUserPasswords(dataSource: DataSource) : Promise<number> {
    const repository = dataSource.getRepository(UserEntity);
    const credentialsService = new UserCredentialsService();

    let count = 0;
    let lastId : string | undefined;

    while (true) {
        const query = repository.createQueryBuilder('user')
            .select(['user.id', 'user.password'])
            .where('user.password IS NOT NULL')
            .andWhere('user.password <> \'\'')
            // the prefixes isBCryptHash() knows
            .andWhere('user.password NOT LIKE \'$2a$%\'')
            .andWhere('user.password NOT LIKE \'$2b$%\'')
            .andWhere('user.password NOT LIKE \'$2x$%\'')
            .andWhere('user.password NOT LIKE \'$2y$%\'')
            .orderBy('user.id', 'ASC')
            .limit(PLAINTEXT_PASSWORD_CHUNK_SIZE);

        if (lastId) {
            query.andWhere('user.id > :lastId', { lastId });
        }

        const rows = await query.getMany();

        for (const row of rows) {
            const password = await credentialsService.protect(row.password!);

            try {
                const result = await repository.createQueryBuilder()
                    .update()
                    .set({ password })
                    .where({ id: row.id, password: row.password })
                    .callListeners(false)
                    .execute();

                count += result.affected ?? 0;
            } catch {
                // a driver error carries the statement parameters, the plaintext among them
                throw new Error('A user password stored in plaintext could not be hashed.');
            }
        }

        if (rows.length < PLAINTEXT_PASSWORD_CHUNK_SIZE) {
            break;
        }

        lastId = rows[rows.length - 1].id;
    }

    return count;
}
