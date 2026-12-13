/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import { createAllowAllActor } from '@authup/server-test-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    ClientEntity,
    ClientRepositoryAdapter,
    DatabaseInjectionKey,
    PolicyRepository,
    PolicyRepositoryAdapter,
    RealmEntity,
    RealmRepositoryAdapter,
} from '../../../../../../src/index.ts';
import { PolicyService, PolicyTypeRegistry } from '../../../../../../src/core/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';

/**
 * Holds an update between its authorization and its write: the uniqueness
 * check is its last step outside the write transaction.
 */
class GatedPolicyRepositoryAdapter extends PolicyRepositoryAdapter {
    gate: Promise<void> = Promise.resolve();

    reached: () => void = () => {};

    override async checkUniqueness(data: Partial<Policy>, existing?: Policy): Promise<void> {
        this.reached();
        await this.gate;

        return super.checkUniqueness(data, existing);
    }
}

// Two updates of one policy, the second committed while the first is between
// its authorization and its write (#4047). On mysql and postgres the first
// re-reads the row under its lock; on sqlite without one, but the
// interleaving is forced, so the re-read sees the change either way.
describe('http/controllers/policy (concurrency)', () => {
    const suite = createTestApplication();
    const actor = createAllowAllActor();

    let service: PolicyService;
    let gated: GatedPolicyRepositoryAdapter;
    let slowService: PolicyService;

    beforeAll(async () => {
        await suite.setup();

        const realmRepository = suite.dataSource.getRepository(RealmEntity);
        const realmRepositoryAdapter = new RealmRepositoryAdapter(
            realmRepository,
            suite.container.resolve(DatabaseInjectionKey.QueryCache),
        );
        const clientRepository = new ClientRepositoryAdapter({
            repository: suite.dataSource.getRepository(ClientEntity),
            realmRepository,
        }, suite.container.resolve(DatabaseInjectionKey.QueryCache));

        service = new PolicyService({
            repository: new PolicyRepositoryAdapter({
                repository: new PolicyRepository(suite.dataSource),
                realmRepository,
            }),
            realmRepository: realmRepositoryAdapter,
            clientRepository,
            policyTypes: new PolicyTypeRegistry(),
        });

        gated = new GatedPolicyRepositoryAdapter({
            repository: new PolicyRepository(suite.dataSource),
            realmRepository,
        });

        slowService = new PolicyService({
            repository: gated,
            realmRepository: realmRepositoryAdapter,
            clientRepository,
            policyTypes: new PolicyTypeRegistry(),
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function race(
        name: string,
        slow: Record<string, any>,
        fast: Record<string, any>,
    ): Promise<Record<string, any>> {
        const policy = await service.create({
            name,
            type: BuiltInPolicyType.IDENTITY,
            invert: true,
            types: ['client'],
        }, actor);

        const reached = Promise.withResolvers<void>();
        const gate = Promise.withResolvers<void>();

        gated.gate = gate.promise;
        gated.reached = reached.resolve;

        const pending = slowService.update(policy.id, slow, actor);

        try {
            await reached.promise;
            await service.update(policy.id, fast, actor);
        } finally {
            gate.resolve();
        }

        await pending;

        return service.getOne(policy.id, actor);
    }

    it('should keep an options change committed while a column update was pending', async () => {
        const stored = await race(
            'identity-race-options',
            { displayName: 'Renamed' },
            { types: ['user'] },
        );

        expect(stored.types).toEqual(['user']);
        expect(stored.displayName).toEqual('Renamed');
    });

    it('should keep a column change committed while an options update was pending', async () => {
        const stored = await race(
            'identity-race-column',
            { types: ['user'] },
            { displayName: 'Renamed' },
        );

        expect(stored.types).toEqual(['user']);
        expect(stored.displayName).toEqual('Renamed');
    });
});
