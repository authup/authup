/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientScope, Scope } from '@authup/core-kit';
import { In, IsNull } from 'typeorm';
import type { Repository } from 'typeorm';
import { ScopeEntity } from '../../../../../adapters/database/domains/index.ts';
import type { IOAuth2ScopeRepository } from '../../../../../core/index.ts';

export class OAuth2ScopeRepository implements IOAuth2ScopeRepository {
    private readonly repository: Repository<ClientScope>;

    constructor(
        repository: Repository<ClientScope>,
    ) {
        this.repository = repository;
    }

    async findByClientId(clientId: string): Promise<Scope[]> {
        const clientScopes = await this.repository.find({
            where: { clientId },
            relations: { scope: true },
        });

        return clientScopes.map((clientScope) => clientScope.scope);
    }

    async findBuiltInByNames(names: string[]): Promise<Scope[]> {
        if (names.length === 0) {
            return [];
        }

        return this.repository.manager.getRepository(ScopeEntity).find({
            where: {
                name: In(names),
                realmId: IsNull(),
                builtIn: true,
            },
        });
    }
}
