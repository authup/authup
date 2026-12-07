/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { PolicyEntity, RealmEntity } from '../../../../../src/adapters/database/domains/index.ts';
import {
    PolicyRepository,
    PolicyRepositoryAdapter,
} from '../../../../../src/app/modules/database/repositories/index.ts';
import { createTestApplication } from '../../../../app/index.ts';
import { createFakeRole } from '../../../../utils/index.ts';

// The parent row and its option rows are one transaction (#3668). The
// failing write is an option name longer than its varchar(255) column,
// which sqlite does not enforce, so the rollback is observable on mysql and
// postgres only.
const enforcesLength = ['mysql', 'postgres'].includes(process.env.DB_TYPE ?? '');

describe.skipIf(!enforcesLength)('app/modules/database/repositories/policy (transaction)', () => {
    const suite = createTestApplication();

    let adapter: PolicyRepositoryAdapter;

    beforeAll(async () => {
        await suite.setup();
        adapter = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(suite.dataSource),
            realmRepository: suite.dataSource.getRepository(RealmEntity),
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should roll the parent back when an option row write fails', async () => {
        const { name } = createFakeRole();
        const entity = adapter.create({
            name,
            type: BuiltInPolicyType.COMPOSITE,
            ['x'.repeat(300)]: 'value',
        } as Partial<Policy>);

        await expect(adapter.save(entity)).rejects.toThrow();

        const stored = await suite.dataSource.getRepository(PolicyEntity).findOneBy({ name });

        expect(stored).toBeNull();
    });

    it('should roll a whole tree back when a child\'s option row write fails', async () => {
        const { name } = createFakeRole();
        const { name: child } = createFakeRole();
        const entity = adapter.create({
            name,
            type: BuiltInPolicyType.COMPOSITE,
            children: [{
                name: child,
                type: BuiltInPolicyType.IDENTITY,
                ['x'.repeat(300)]: 'value',
            } as Partial<Policy> as Policy],
        } as Partial<Policy>);

        await expect(adapter.save(entity)).rejects.toThrow();

        const repository = suite.dataSource.getRepository(PolicyEntity);

        expect(await repository.findOneBy({ name })).toBeNull();
        expect(await repository.findOneBy({ name: child })).toBeNull();
    });

    it('should keep the stored options when an update fails', async () => {
        const { name } = createFakeRole();
        const entity = adapter.create({
            name,
            type: BuiltInPolicyType.COMPOSITE,
            decisionStrategy: 'unanimous',
        } as Partial<Policy>);

        await adapter.save(entity);

        const loaded = await adapter.findOneBy({ id: entity.id });

        await expect(adapter.save(adapter.merge(loaded!, {
            displayName: 'changed',
            decisionStrategy: 'unanimous',
            ['x'.repeat(300)]: 'value',
        } as Partial<Policy>))).rejects.toThrow();

        const stored = await adapter.findOneById(entity.id);

        expect(stored!.displayName).not.toEqual('changed');
        expect((stored as Record<string, any>).decisionStrategy).toEqual('unanimous');
    });
});
