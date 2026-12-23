/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { BuiltInPolicyType } from '@authup/access';
import type { Permission, Policy, Role } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { MemoryEntityRepository } from '@repoly/memory';
import { createAllowAllActor } from '@authup/server-test-kit';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { findClientOwnedRowByKey } from '../../../../../src/core/entities/client/owner-realm.ts';
import { PermissionService } from '../../../../../src/core/entities/permission/service.ts';
import { PolicyService } from '../../../../../src/core/entities/policy/service.ts';
import { RoleService } from '../../../../../src/core/entities/role/service.ts';
import { PolicyTypeRegistry } from '../../../../../src/core/security/policy/registry.ts';
import { FakeClientRepository } from './fake-repository.ts';
import { FakePermissionRepository } from '../permission/fake-repository.ts';
import { FakePolicyRepository } from '../policy/fake-repository.ts';
import { FakeRealmRepository } from '../realm/fake-repository.ts';
import { FakeRoleRepository } from '../role/fake-repository.ts';

type OwnedRow = {
    id: string,
    name: string,
    realmId: string | null,
    clientId: string | null,
};

type Subject = {
    repository: MemoryEntityRepository<any>,
    getOne(key: string, realm: string | undefined, clientId?: string): Promise<OwnedRow>,
};

type SubjectContext = {
    realmRepository: FakeRealmRepository,
    clientRepository: FakeClientRepository,
};

const subjects : Record<string, (ctx: SubjectContext) => Subject> = {
    permission: ({ realmRepository, clientRepository }) => {
        const repository = new FakePermissionRepository();
        const service = new PermissionService({
            repository,
            realmRepository,
            clientRepository,
            roleRepository: new FakeRoleRepository(),
            rolePermissionRepository: new MemoryEntityRepository(),
            policyRepository: new FakePolicyRepository(),
            permissionPolicyRepository: new MemoryEntityRepository(),
        });

        return {
            repository,
            getOne: (key, realm, clientId) => service.getOne(key, createAllowAllActor(), {
                realmKey: realm,
                clientKey: clientId,
            }) as Promise<Permission & OwnedRow>,
        };
    },
    policy: ({ realmRepository, clientRepository }) => {
        const repository = new FakePolicyRepository();
        const service = new PolicyService({
            repository,
            realmRepository,
            clientRepository,
            policyTypes: new PolicyTypeRegistry(),
        });

        return {
            repository,
            getOne: (key, realm, clientId) => service.getOne(key, createAllowAllActor(), {
                realmKey: realm,
                clientKey: clientId,
            }) as Promise<Policy & OwnedRow>,
        };
    },
    role: ({ realmRepository, clientRepository }) => {
        const repository = new FakeRoleRepository();
        const service = new RoleService({
            repository,
            realmRepository,
            clientRepository,
        });

        // a role is not read under a realm route: the realm stays open
        return {
            repository,
            getOne: (key, _realm, clientId) => service.getOne(key, createAllowAllActor(), { clientKey: clientId }) as Promise<Role & OwnedRow>,
        };
    },
};

describe('core/entities/client/owned-name-key (#4059)', () => {
    const realmId = randomUUID();
    const clientId = randomUUID();

    describe.each(Object.keys(subjects))('%s getOne', (name) => {
        let subject: Subject;

        beforeEach(() => {
            const clientRepository = new FakeClientRepository();

            clientRepository.seed({
                id: clientId,
                name: 'app',
                realmId,
            });

            subject = subjects[name]({ realmRepository: new FakeRealmRepository(), clientRepository });
        });

        function seed(owner: string | null): OwnedRow {
            return subject.repository.seed({
                id: randomUUID(),
                name: 'foo',
                realmId,
                clientId: owner,
                ...(name === 'policy' ? { type: BuiltInPolicyType.COMPOSITE, invert: false } : {}),
            }) as OwnedRow;
        }

        it('should answer the clientless row for a bare name, the owned row seeded first', async () => {
            seed(clientId);

            const clientless = seed(null);

            const entity = await subject.getOne('foo', realmId);

            expect(entity.id).toEqual(clientless.id);
        });

        it('should answer the clientless row for a bare name, the owned row seeded last', async () => {
            const clientless = seed(null);

            seed(clientId);

            const entity = await subject.getOne('foo', realmId);

            expect(entity.id).toEqual(clientless.id);
        });

        it('should answer 404 for a bare name when only a client owns it', async () => {
            seed(clientId);

            await expect(subject.getOne('foo', realmId))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        it('should answer the owned row for a name with its client', async () => {
            seed(null);

            const owned = seed(clientId);

            const entity = await subject.getOne('foo', realmId, clientId.toUpperCase());

            expect(entity.id).toEqual(owned.id);
        });

        it('should answer 404 for a name with a malformed client', async () => {
            seed(clientId);

            await expect(subject.getOne('foo', realmId, 'not-a-uuid'))
                .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
        });

        if (name === 'role') {
            it('should answer 404 for a name with a client name, since a role read leaves the realm open', async () => {
                seed(clientId);

                await expect(subject.getOne('foo', realmId, 'app'))
                    .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
            });
        } else {
            it('should answer the owned row for a name with its client name in the realm', async () => {
                seed(null);

                const owned = seed(clientId);

                const entity = await subject.getOne('foo', realmId, 'App');

                expect(entity.id).toEqual(owned.id);
            });

            it('should answer 404 for a client name of another realm', async () => {
                seed(clientId);

                await expect(subject.getOne('foo', randomUUID(), 'app'))
                    .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
            });

            it('should answer 404 for a client name no client carries', async () => {
                seed(clientId);

                await expect(subject.getOne('foo', realmId, 'unknown'))
                    .rejects.toMatchObject({ code: ErrorCode.ENTITY_NOT_FOUND });
            });
        }

        it('should answer an owned row by its id', async () => {
            const owned = seed(clientId);

            const entity = await subject.getOne(owned.id, realmId);

            expect(entity.id).toEqual(owned.id);
        });
    });

    describe('findClientOwnedRowByKey', () => {
        let repository: MemoryEntityRepository<OwnedRow>;
        let ctx: {
            repository: MemoryEntityRepository<OwnedRow>,
            realmRepository: FakeRealmRepository,
            clientRepository: FakeClientRepository,
        };

        beforeEach(() => {
            repository = new MemoryEntityRepository<OwnedRow>({ defaults: { realmId: null, clientId: null } });
            ctx = {
                repository,
                realmRepository: new FakeRealmRepository(),
                clientRepository: new FakeClientRepository(),
            };
            ctx.clientRepository.seed({
                id: clientId,
                name: 'app',
                realmId,
            });
        });

        it('should pin the global row when the realm is null', async () => {
            repository.seed({ name: 'foo', realmId });

            const global = repository.seed({ name: 'foo' });

            const entity = await findClientOwnedRowByKey('foo', ctx, { realmKey: null });

            expect(entity?.id).toEqual(global.id);
        });

        it('should match nothing when the realm is null and only a realm holds the name', async () => {
            repository.seed({ name: 'foo', realmId });

            await expect(findClientOwnedRowByKey('foo', ctx, { realmKey: null }))
                .resolves.toBeNull();
        });

        it('should find the owned row by its client whatever realm is given as null', async () => {
            const owned = repository.seed({
                name: 'foo',
                realmId,
                clientId,
            });

            const entity = await findClientOwnedRowByKey('foo', ctx, { realmKey: null, clientKey: clientId });

            expect(entity?.id).toEqual(owned.id);
        });

        it('should match nothing for a client name without a realm', async () => {
            repository.seed({
                name: 'foo',
                realmId,
                clientId,
            });

            await expect(findClientOwnedRowByKey('foo', ctx, { clientKey: 'app' }))
                .resolves.toBeNull();
            await expect(findClientOwnedRowByKey('foo', ctx, { realmKey: null, clientKey: 'app' }))
                .resolves.toBeNull();
        });

        it('should match nothing in a realm that does not resolve', async () => {
            repository.seed({ name: 'foo', realmId });

            await expect(findClientOwnedRowByKey('foo', ctx, { realmKey: 'unknown-realm' }))
                .resolves.toBeNull();
        });
    });
});
