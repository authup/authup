/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Key } from '@authup/core-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import type { IKeyRepository } from '../../../../../src/core/entities/key/types.ts';

export class FakeKeyRepository extends MemoryEntityRepository<Key> implements IKeyRepository {
    constructor() {
        // a loaded row carries every column: a realm-bound row always has a realm
        super({
            defaults: { realmId: randomUUID() },
            entity: 'key',
            scopeProperties: ['realmId'],
            uniqueProperties: [['name', 'realmId']],
        });
    }

    public blobReferences = 0;

    public countBlobReferencesCalls: string[] = [];

    async countBlobReferences(keyId: string): Promise<number> {
        this.countBlobReferencesCalls.push(keyId);

        return this.blobReferences;
    }

    async findHighestPriority(realmId: string, use: string): Promise<number | null> {
        const priorities = this.getAll()
            .filter((entity) => entity.realmId === realmId && entity.use === use)
            .map((entity) => entity.priority);

        return priorities.length > 0 ? Math.max(...priorities) : null;
    }
}
