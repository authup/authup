/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityConflictError } from '@authup/errors';
import type { ApiTokenRecord } from '../types.ts';
import type { IApiTokenRepository } from './types.ts';

/** Tokens in the memory of one process, gone with it. */
export class MemoryApiTokenRepository implements IApiTokenRepository {
    protected records = new Map<string, ApiTokenRecord>();

    async findMany() : Promise<ApiTokenRecord[]> {
        return this.records.values().map((record) => structuredClone(record)).toArray();
    }

    async findOneById(id: string) : Promise<ApiTokenRecord | undefined> {
        return structuredClone(this.records.get(id));
    }

    async findOneByHash(hash: string) : Promise<ApiTokenRecord | undefined> {
        return structuredClone(this.records.values().find((record) => record.hash === hash));
    }

    async insert(record: ApiTokenRecord) : Promise<void> {
        const isTaken = this.records.values()
            .some((other) => other.id === record.id || other.name === record.name || other.hash === record.hash);

        if (isTaken) {
            throw new EntityConflictError({ entity: 'API token' });
        }

        this.records.set(record.id, structuredClone(record));
    }

    async remove(id: string) : Promise<boolean> {
        return this.records.delete(id);
    }

    async setLastUsedAt(id: string, lastUsedAt: number) : Promise<void> {
        const record = this.records.get(id);

        if (record) {
            record.lastUsedAt = lastUsedAt;
        }
    }
}
