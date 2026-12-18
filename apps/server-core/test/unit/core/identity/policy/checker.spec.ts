/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import { BuiltInPolicyType, PolicyError } from '@authup/access';
import { IdentityType, REALM_MASTER_NAME } from '@authup/core-kit';
import { EntityNotFoundError } from '@authup/errors';
import { createNanoID } from '@authup/kit';
import { createAllowAllActor } from '@authup/server-test-kit';
import type { ActorContext } from '@authup/server-kit';
import type { UserEntity } from '../../../../../src/index.ts';
import {
    ClientEntity,
    PolicyRepository,
    RealmEntity,
    UserRepository,
} from '../../../../../src/index.ts';
import { PolicyCheckerService, PolicyTypeRegistry } from '../../../../../src/core/index.ts';
import type { IIdentityPermissionProvider } from '../../../../../src/core/index.ts';
import { IdentityInjectionKey } from '../../../../../src/app/modules/identity/index.ts';
import { ClientRepositoryAdapter } from '../../../../../src/app/modules/database/repositories/client/repository.ts';
import { PolicyRepositoryAdapter } from '../../../../../src/app/modules/database/repositories/policy/repository.ts';
import { RealmRepositoryAdapter } from '../../../../../src/app/modules/database/repositories/realm/repository.ts';
import { DatabaseInjectionKey } from '../../../../../src/app/index.ts';
import { createTestApplication } from '../../../../app/index.ts';

describe('core/identity/policy/checker', () => {
    const suite = createTestApplication();

    let service: PolicyCheckerService;
    let adminUser: UserEntity;

    beforeAll(async () => {
        await suite.setup();

        const userRepository = new UserRepository(suite.dataSource);

        adminUser = await userRepository.findOneByOrFail({ name: 'admin', realm: { name: REALM_MASTER_NAME } }) as unknown as UserEntity;

        const realmEntityRepository = suite.dataSource.getRepository(RealmEntity);
        const realmRepository = new RealmRepositoryAdapter(realmEntityRepository, suite.container.resolve(DatabaseInjectionKey.QueryCache));
        const policyRepository = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(suite.dataSource),
            realmRepository: realmEntityRepository,
        });
        const identityPermissionProvider = (suite as any).container.resolve(
            IdentityInjectionKey.PermissionProvider,
        ) as IIdentityPermissionProvider;

        service = new PolicyCheckerService({
            repository: policyRepository,
            treeProvider: new PolicyRepository(suite.dataSource),
            realmRepository,
            clientRepository: new ClientRepositoryAdapter({
                repository: suite.dataSource.getRepository(ClientEntity),
                realmRepository: realmEntityRepository,
            }, suite.container.resolve(DatabaseInjectionKey.QueryCache)),
            identityResolver: suite.container.resolve(IdentityInjectionKey.Resolver),
            identityPermissionProvider,
            policyTypes: new PolicyTypeRegistry(),
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('throws EntityNotFoundError for an unknown policy', async () => {
        await expect(
            service.check(createNanoID(), {}, createAllowAllActor()),
        ).rejects.toBeInstanceOf(EntityNotFoundError);
    });

    it('resolves when an identity policy passes for the supplied identity', async () => {
        const policyRepository = new PolicyRepository(suite.dataSource);
        const policy = await policyRepository.save(policyRepository.create({
            type: BuiltInPolicyType.IDENTITY,
            name: BuiltInPolicyType.IDENTITY,
            builtIn: true,
        }));

        await expect(service.check(
            policy.id,
            {
                [BuiltInPolicyType.IDENTITY]: {
                    type: IdentityType.USER,
                    id: adminUser.id,
                },
            },
            createAllowAllActor(),
        )).resolves.toBeUndefined();
    });

    it('rejects when the policy evaluation does not succeed', async () => {
        const policyRepository = new PolicyRepository(suite.dataSource);
        const policy = await policyRepository.save(policyRepository.create({
            type: BuiltInPolicyType.IDENTITY,
            name: `${BuiltInPolicyType.IDENTITY}-denial`,
            builtIn: true,
        }));

        await expect(service.check(
            policy.id,
            {},
            createAllowAllActor(),
        )).rejects.toBeInstanceOf(PolicyError);
    });

    it('safeCheck wraps failures into Result<null>', async () => {
        const result = await service.safeCheck(createNanoID(), {}, createAllowAllActor());

        expect(result.success).toBe(false);

        if (!result.success) {
            expect(result.error).toBeInstanceOf(EntityNotFoundError);
        }
    });

    it('evaluates the actor when the data names no subject, and never rewrites the data', async () => {
        const policyRepository = new PolicyRepository(suite.dataSource);
        const policy = await policyRepository.save(policyRepository.create({
            type: BuiltInPolicyType.IDENTITY,
            name: createNanoID(),
            builtIn: true,
        }));

        const actor : ActorContext = {
            ...createAllowAllActor(),
            identity: { type: IdentityType.USER, data: adminUser },
        };

        await expect(service.check(policy.id, {}, actor)).resolves.toBeUndefined();
        await expect(service.check(policy.id, {}, createAllowAllActor())).rejects.toBeInstanceOf(PolicyError);
        await expect(service.check(policy.id, { [BuiltInPolicyType.IDENTITY]: null }, actor)).rejects.toBeInstanceOf(PolicyError);

        const reference = { type: IdentityType.USER, id: adminUser.id };
        const data = { [BuiltInPolicyType.IDENTITY]: reference };

        await expect(service.check(policy.id, data, actor)).resolves.toBeUndefined();
        expect(data[BuiltInPolicyType.IDENTITY]).toBe(reference);
        expect(reference).toEqual({ type: IdentityType.USER, id: adminUser.id });
    });
});
