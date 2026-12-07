/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider } from '@authup/core-kit';
import type { DataSource, EntityManager } from 'typeorm';
import { InstanceChecker, Repository } from 'typeorm';
import { IdentityProviderEntity } from './entity.ts';

export class IdentityProviderRepository extends Repository<IdentityProvider> {
    constructor(instance: DataSource | EntityManager) {
        super(
            IdentityProviderEntity,
            InstanceChecker.isDataSource(instance) ? instance.manager : instance,
        );
    }
}
