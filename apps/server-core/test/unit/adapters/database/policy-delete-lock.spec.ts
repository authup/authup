/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { Policy, Realm } from '@authup/core-kit';
import { BuiltInPolicyType } from '@authup/access';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import {
    DatabaseInjectionKey,
    PolicyRepository,
    PolicyRepositoryAdapter,
    RealmEntity,
    RealmRepositoryAdapter,
} from '../../../../src/index.ts';
import { createTestApplication } from '../../../app/index.ts';

// A policy delete removes the whole subtree, so the rows it reads under its
// lock must block a child insert referencing one of them: FOR NO KEY UPDATE
// would let the insert through, and the cascade would remove the new child
// without its delete being evaluated.
describe.skipIf(process.env.DB_TYPE !== 'postgres')('adapters/database/policy delete lock (postgres)', () => {
    const suite = createTestApplication();

    let realm: Realm;
    let policyRepository: PolicyRepositoryAdapter;

    beforeAll(async () => {
        await suite.setup();

        const realmRepository = suite.dataSource.getRepository(RealmEntity);
        const queryCache = suite.container.resolve(DatabaseInjectionKey.QueryCache);

        realm = await new RealmRepositoryAdapter(realmRepository, queryCache).resolve('', true);
        policyRepository = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(suite.dataSource),
            realmRepository,
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    async function insertChildWithLockTimeout(parentId: string) : Promise<void> {
        const runner = suite.dataSource.createQueryRunner();

        try {
            await runner.startTransaction();
            await runner.query('SET LOCAL lock_timeout = \'500ms\'');
            await runner.query(
                'INSERT INTO auth_policies (id, name, type, invert, built_in, parent_id, realm_id) VALUES ($1, $2, $3, false, false, $4, $5)',
                [randomUUID(), `child-${randomUUID()}`, BuiltInPolicyType.COMPOSITE, parentId, realm.id],
            );
            await runner.commitTransaction();
        } catch (e) {
            await runner.rollbackTransaction();

            throw e;
        } finally {
            await runner.release();
        }
    }

    it('should block a child insert under the policy and under a descendant while a delete holds them', async () => {
        const root = await policyRepository.save(policyRepository.create({
            name: `root-${randomUUID()}`,
            type: BuiltInPolicyType.COMPOSITE,
            realmId: realm.id,
        }) as Policy);
        const child = await policyRepository.save(policyRepository.create({
            name: `child-${randomUUID()}`,
            type: BuiltInPolicyType.COMPOSITE,
            realmId: realm.id,
            parentId: root.id,
        }) as Policy);

        await policyRepository.transaction(async (repository) => {
            const current = await repository.findOneBy({ id: root.id });
            const descendants = await repository.findDescendants(current as Policy);

            expect(descendants.map((descendant) => descendant.id)).toEqual([child.id]);

            await expect(insertChildWithLockTimeout(root.id)).rejects.toMatchObject({ driverError: { code: '55P03' } });
            await expect(insertChildWithLockTimeout(child.id)).rejects.toMatchObject({ driverError: { code: '55P03' } });
        }, { lock: 'write-non-key' });
    });
});
