/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserAttribute } from '@authup/core-kit';
import { isUUID } from '@authup/kit';
import { TypeormAttributeRepository } from '@repoly/typeorm';
import { EntityRelationError } from 'repoly';
import type { Repository } from 'typeorm';
import type { IUserAttributeRepository } from '../../../../../core/index.ts';
import { UserAttributeEntity } from '../../../../../adapters/database/domains/index.ts';
import { USER_ATTRIBUTE_STORE, omitLegacyAttributeKey } from '../attribute/index.ts';
import { buildQueryOptions } from '../query.ts';

export class UserAttributeRepositoryAdapter extends TypeormAttributeRepository<UserAttribute> implements IUserAttributeRepository {
    constructor(repository: Repository<UserAttribute>) {
        super(repository, {
            alias: 'userAttribute',
            target: UserAttributeEntity,
            entity: 'user attribute',
            store: USER_ATTRIBUTE_STORE,
            query: buildQueryOptions(UserAttributeEntity),
        });
    }

    override async save(entity: UserAttribute): Promise<UserAttribute> {
        return Object.assign(entity, await super.save(omitLegacyAttributeKey(entity)));
    }

    override async validateRelations(data: Partial<UserAttribute>): Promise<void> {
        // a non-uuid owner can reference no row: refuse it the way the lookup
        // does on every dialect, before postgres fails to parse the bind
        if (typeof data.userId === 'string' && !isUUID(data.userId)) {
            throw new EntityRelationError({
                message: 'The user of the user attribute does not exist.',
                relation: 'user',
            });
        }

        await super.validateRelations(data);
    }
}
