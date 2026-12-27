/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    DatabaseInjectionKey,
    IdentityProviderAccountEntity,
    IdentityProviderAccountRepositoryAdapter,
    IdentityProviderEntity,
    PathEntity,
    PathRepositoryAdapter,
    RealmEntity,
    UserEntity,
} from '../../../../src/index.ts';
import { createTestApplication } from '../../../app/index.ts';
import { createFakeUser } from '../../../utils/index.ts';

// postgres answers the COMMIT of an aborted transaction with a rollback and no
// error, so a write whose audit statement failed (and was swallowed) must be
// refused instead of reported as done.
describe.skipIf(process.env.DB_TYPE !== 'postgres')('adapters/database/checked-transaction (postgres)', () => {
    const suite = createTestApplication();

    let realmId: string;

    beforeAll(async () => {
        await suite.setup();

        const realm = await suite.dataSource.getRepository(RealmEntity).findOneByOrFail({ name: 'master' });

        realmId = realm.id;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    function failAuditStatement() {
        const publisher = suite.container.resolve(DatabaseInjectionKey.DomainEventPublisher);

        return vi.spyOn(publisher, 'safePublish').mockImplementation(async (ctx) => {
            await (ctx.transaction as EntityManager)
                .query('SELECT * FROM auth_missing')
                .catch(() => undefined);
        });
    }

    it('should reject a folder write the database rolled back', async () => {
        const repository = suite.dataSource.getRepository(PathEntity);
        const name = `checked-${randomUUID()}`;
        const entity = await repository.save(repository.create({
            name, 
            path: name, 
            realmId, 
        }));

        const spy = failAuditStatement();
        const adapter = new PathRepositoryAdapter({
            repository,
            realmRepository: suite.dataSource.getRepository(RealmEntity),
        });

        await expect(adapter.transaction(async (bound) => {
            const current = await bound.findOneBy({ id: entity.id });

            return bound.save(bound.merge(current!, { description: 'changed' }));
        }, { lock: 'write-non-key' })).rejects.toThrow();

        expect(spy).toHaveBeenCalled();
        expect((await repository.findOneByOrFail({ id: entity.id })).description).toBeNull();
    });

    it('should reject an account unlink the database rolled back', async () => {
        const users = suite.dataSource.getRepository(UserEntity);
        const user = await users.save(users.create({ ...createFakeUser(), realmId }));

        const providers = suite.dataSource.getRepository(IdentityProviderEntity);
        const provider = await providers.save(providers.create({
            name: `checked-${randomUUID()}`,
            protocol: 'oidc',
            enabled: true,
            realmId,
        }));

        const repository = suite.dataSource.getRepository(IdentityProviderAccountEntity);
        const account = await repository.save(repository.create({
            providerUserId: randomUUID(),
            providerId: provider.id,
            providerRealmId: realmId,
            userId: user.id,
            userRealmId: realmId,
        }));
        const { id } = account;

        const spy = failAuditStatement();
        const adapter = new IdentityProviderAccountRepositoryAdapter(suite.dataSource);

        await expect(adapter.removeGuarded(account, true)).rejects.toThrow();

        expect(spy).toHaveBeenCalled();
        expect(await repository.countBy({ id })).toEqual(1);
    });
});
