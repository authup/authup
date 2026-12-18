/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { splitPath } from '@authup/core-kit';
import type { Path } from '@authup/core-kit';
import { ensurePath } from '../../../entities/path/helpers.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { PathProvisioningEntity } from '../../entities/path/types.ts';
import type { ProvisioningEntityStrategy } from '../../strategy/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import type { PathProvisioningSynchronizerContext } from './types.ts';

/**
 * The two columns a file may write. `path` is the address the folder is
 * looked up by, and `name` / `parentId` are derived from it, so neither is
 * ever taken from an entry.
 */
const WRITABLE_ATTRIBUTES = ['displayName', 'description'] as const;

export class PathProvisioningSynchronizer extends BaseProvisioningSynchronizer<PathProvisioningEntity> {
    protected repository : IPathRepository;

    constructor(ctx: PathProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
    }

    /**
     * Parents first: a folder created on the way to one below it exists by the
     * time its own entry runs, which createOnly then leaves alone.
     */
    override async synchronizeMany(input: PathProvisioningEntity[]): Promise<PathProvisioningEntity[]> {
        const depth = (entity: PathProvisioningEntity) => splitPath(entity.attributes.path).length;

        return super.synchronizeMany([...input].sort((a, b) => depth(a) - depth(b)));
    }

    async synchronize(input: PathProvisioningEntity): Promise<PathProvisioningEntity> {
        const strategy = normalizeEntityProvisioningStrategy(input.strategy);
        // The realm synchronizer stamps the realm of a nested entry, so one
        // without it is global. Spelled as null: an undefined key is dropped
        // from the lookup, which then matches the folder of any realm.
        const realmId = input.attributes.realmId ?? null;
        const path = input.attributes.path.trim().toLowerCase();

        const existing = await this.repository.findOneBy({ realmId, path });

        if (strategy.type === ProvisioningEntityStrategyType.ABSENT) {
            if (existing) {
                await this.repository.remove(existing);
            }

            return {
                ...input,
                attributes: existing ? { ...existing } : input.attributes,
            };
        }

        let entity = existing || await ensurePath(this.repository, realmId, path);

        const attributes = this.selectAttributes(input, strategy);
        const apply = !existing ||
            strategy.type === ProvisioningEntityStrategyType.MERGE ||
            strategy.type === ProvisioningEntityStrategyType.REPLACE;

        if (apply && Object.keys(attributes).length > 0) {
            entity = this.repository.merge(entity, attributes);
            entity = await this.repository.save(entity);
        }

        return {
            ...input,
            attributes: { ...entity },
        };
    }

    /**
     * The declared subset of the writable columns. A key the entry does not
     * carry is left out rather than written as `undefined`, so an entry
     * naming only the path never clears a folder's display name.
     */
    protected selectAttributes(
        input: PathProvisioningEntity,
        strategy: ProvisioningEntityStrategy<Path>,
    ): Partial<Path> {
        const selection = strategy.type === ProvisioningEntityStrategyType.MERGE ?
            strategy.attributes :
            undefined;

        const attributes : Partial<Path> = {};

        for (const key of WRITABLE_ATTRIBUTES) {
            if (typeof input.attributes[key] === 'undefined') {
                continue;
            }

            if (selection && !selection.includes(key)) {
                continue;
            }

            attributes[key] = input.attributes[key];
        }

        return attributes;
    }
}
