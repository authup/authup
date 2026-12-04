/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { User } from '@authup/core-kit';
import { getUserAttributeKind } from '@authup/core-kit';
import type { DataSource, EntityManager } from 'typeorm';
import { EARepository } from '../../extra-attribute-repository/index.ts';
import { UserAttributeEntity } from '../user-attribute/index.ts';
import { UserEntity } from './entity.ts';

export class UserRepository extends EARepository<User, UserAttributeEntity> {
    constructor(instance: DataSource | EntityManager) {
        super(instance, {
            attributeProperties: (input, parent) => {
                input.userId = parent.id;
                input.realmId = parent.realmId;

                return input;
            },
            entity: UserEntity,
            entityPrimaryColumn: 'id',
            attributeEntity: UserAttributeEntity,
            attributeForeignColumn: 'userId',
            attributeKind: getUserAttributeKind,
        });
    }
}
