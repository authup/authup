/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RoleAttribute } from '@authup/core-kit';
import { isUUID } from '@authup/kit';
import { TypeormAttributeRepository } from '@repoly/typeorm';
import { EntityRelationError } from 'repoly';
import type { Repository } from 'typeorm';
import type { IRoleAttributeRepository } from '../../../../../core/index.ts';
import { RoleAttributeEntity } from '../../../../../adapters/database/domains/index.ts';
import { ROLE_ATTRIBUTE_STORE, omitLegacyAttributeKey } from '../attribute/index.ts';
import { buildQueryOptions } from '../query.ts';

export class RoleAttributeRepositoryAdapter extends TypeormAttributeRepository<RoleAttribute> implements IRoleAttributeRepository {
    constructor(repository: Repository<RoleAttribute>) {
        super(repository, {
            alias: 'roleAttribute',
            target: RoleAttributeEntity,
            entity: 'role attribute',
            store: ROLE_ATTRIBUTE_STORE,
            query: buildQueryOptions(RoleAttributeEntity),
        });
    }

    override async save(entity: RoleAttribute): Promise<RoleAttribute> {
        return Object.assign(entity, await super.save(omitLegacyAttributeKey(entity)));
    }

    override async validateRelations(data: Partial<RoleAttribute>): Promise<void> {
        // a non-uuid owner can reference no row: refuse it the way the lookup
        // does on every dialect, before postgres fails to parse the bind
        if (typeof data.roleId === 'string' && !isUUID(data.roleId)) {
            throw new EntityRelationError({
                message: 'The role of the role attribute does not exist.',
                relation: 'role',
            });
        }

        await super.validateRelations(data);
    }
}
