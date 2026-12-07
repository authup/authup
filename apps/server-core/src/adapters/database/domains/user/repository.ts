/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { User } from '@authup/core-kit';
import type { DataSource, EntityManager } from 'typeorm';
import { InstanceChecker, Repository } from 'typeorm';
import { UserEntity } from './entity.ts';

export class UserRepository extends Repository<User> {
    constructor(instance: DataSource | EntityManager) {
        super(
            UserEntity,
            InstanceChecker.isDataSource(instance) ? instance.manager : instance,
        );
    }
}
