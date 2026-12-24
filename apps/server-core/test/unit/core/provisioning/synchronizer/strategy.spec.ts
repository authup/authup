/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Scope } from '@authup/core-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { MemoryEntityRepository } from '@repoly/memory';
import type { IScopeRepository } from '../../../../../src/core/entities/index.ts';
import type { ProvisioningEntityStrategy } from '../../../../../src/core/provisioning/strategy/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import { ScopeProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/scope/module.ts';

describe('core/provisioning/synchronizer strategy', () => {
    let repository: MemoryEntityRepository<Scope> & IScopeRepository;
    let synchronizer: ScopeProvisioningSynchronizer;

    const declare = (strategy?: ProvisioningEntityStrategy<Scope>) => synchronizer.synchronize({
        strategy,
        attributes: { name: 'reports', displayName: 'Declared' },
    });

    const seed = () => repository.seed({
        name: 'reports',
        realmId: null,
        displayName: 'Stored',
        description: 'kept',
    });

    beforeEach(() => {
        repository = new MemoryEntityRepository<Scope>() as MemoryEntityRepository<Scope> & IScopeRepository;
        synchronizer = new ScopeProvisioningSynchronizer({ repository });
    });

    it.each([
        [undefined],
        [{ type: ProvisioningEntityStrategyType.CREATE_ONLY }],
        [{ type: ProvisioningEntityStrategyType.MERGE }],
        [{ type: ProvisioningEntityStrategyType.REPLACE }],
    ] satisfies [ProvisioningEntityStrategy<Scope> | undefined][])('should create a missing row (%j)', async (strategy) => {
        const output = await declare(strategy);

        expect(repository.getAll()).toHaveLength(1);
        expect(output.attributes.id).toEqual(repository.getAll()[0].id);
        expect(output.attributes.displayName).toEqual('Declared');
    });

    it.each([
        [undefined],
        [{ type: ProvisioningEntityStrategyType.CREATE_ONLY }],
    ] satisfies [ProvisioningEntityStrategy<Scope> | undefined][])('should leave an existing row alone without a write (%j)', async (strategy) => {
        const stored = seed();
        const save = vi.spyOn(repository, 'save');

        const output = await declare(strategy);

        expect(save).not.toHaveBeenCalled();
        expect(output.attributes.id).toEqual(stored.id);
        expect(repository.getAll()[0].displayName).toEqual('Stored');
    });

    it('should merge the declared attributes onto an existing row', async () => {
        const stored = seed();

        const output = await declare({ type: ProvisioningEntityStrategyType.MERGE });

        expect(repository.getAll()).toHaveLength(1);
        expect(output.attributes.id).toEqual(stored.id);
        expect(output.attributes.displayName).toEqual('Declared');
        expect(output.attributes.description).toEqual('kept');
    });

    it('should merge only the attributes the strategy names', async () => {
        seed();

        const output = await synchronizer.synchronize({
            strategy: { type: ProvisioningEntityStrategyType.MERGE, attributes: ['description'] },
            attributes: {
                name: 'reports',
                displayName: 'Declared',
                description: 'declared',
            },
        });

        expect(output.attributes.displayName).toEqual('Stored');
        expect(output.attributes.description).toEqual('declared');
    });

    it('should replace an existing row under its id', async () => {
        const stored = seed();

        const output = await declare({ type: ProvisioningEntityStrategyType.REPLACE });

        expect(repository.getAll()).toHaveLength(1);
        expect(output.attributes.id).toEqual(stored.id);
        expect(output.attributes.displayName).toEqual('Declared');
        expect(output.attributes.description).toBeUndefined();
    });

    it('should remove an existing row and answer it', async () => {
        const stored = seed();

        const output = await declare({ type: ProvisioningEntityStrategyType.ABSENT });

        expect(repository.getAll()).toHaveLength(0);
        expect(output.attributes.id).toEqual(stored.id);
    });

    it('should write nothing for an absent row that does not exist', async () => {
        const save = vi.spyOn(repository, 'save');

        const output = await declare({ type: ProvisioningEntityStrategyType.ABSENT });

        expect(save).not.toHaveBeenCalled();
        expect(repository.getAll()).toHaveLength(0);
        expect(output.attributes.id).toBeUndefined();
    });
});
