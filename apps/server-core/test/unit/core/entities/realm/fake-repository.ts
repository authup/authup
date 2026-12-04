/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Realm } from '@authup/core-kit';
import { REALM_MASTER_NAME } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { isUUID } from '@authup/kit';
import type { IRealmRepository } from '../../../../../src/core/entities/realm/types.ts';
import { FakeEntityRepository } from '@authup/server-test-kit';

export class FakeRealmRepository extends FakeEntityRepository<Realm> implements IRealmRepository {
    private masterRealm: Realm;

    constructor() {
        super();
        this.masterRealm = {
            id: randomUUID(),
            name: REALM_MASTER_NAME,
            displayName: null,
            description: null,
            builtIn: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        this.seed([this.masterRealm]);
    }

    async findOneByName(name: string): Promise<Realm | null> {
        return super.findOneByName(name.trim().toLowerCase());
    }

    async resolveId(key: string): Promise<string | null> {
        if (isUUID(key)) {
            return key;
        }

        const entity = await this.findOneByName(key);

        return entity ? entity.id : null;
    }

    async resolve(id: string | undefined, withFallback: true): Promise<Realm>;

    async resolve(id: string | undefined, withFallback?: boolean): Promise<Realm | null>;

    async resolve(id: string | undefined, withFallback?: boolean): Promise<Realm | null> {
        if (id) {
            const entity = await this.findOneByIdOrName(id);

            if (entity) {
                return entity;
            }
        }

        if (withFallback) {
            return this.masterRealm;
        }

        return null;
    }

    async loadSettings(): Promise<void> {
        // the fake keeps settings on the realm object itself
    }

    async resolveOrFail(key: string): Promise<Realm> {
        const entity = await this.resolve(key);

        if (!entity) {
            throw new ValidationError(`The realmId '${key}' does not reference an existing realm.`);
        }

        return entity;
    }

    getMasterRealm(): Realm {
        return this.masterRealm;
    }
}
