/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type {
    ClientPermission,
    ClientRole,
    ClientScope,
    Permission,
    Role,
    Scope,
} from '@authup/core-kit';
import { isBCryptHash } from '@authup/kit';
import { hash } from '@authup/server-kit';
import { MemoryEntityRepository } from '@repoly/memory';
import { ErrorCode } from '@authup/errors';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { ClientCertificateIdentityProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/client-certificate-identity/index.ts';
import { ClientProvisioningSynchronizer } from '../../../../../src/core/provisioning/synchronizer/client/module.ts';
import type { ClientProvisioningEntity } from '../../../../../src/core/provisioning/entities/client/types.ts';
import type { ClientTokenExchangeCapabilityProvisioningEntity } from '../../../../../src/core/provisioning/entities/client-token-exchange-capability/index.ts';
import { ProvisioningEntityStrategyType } from '../../../../../src/core/provisioning/strategy/index.ts';
import type {
    IClientPermissionRepository,
    IClientRoleRepository,
    IClientScopeRepository,
    IPermissionRepository,
    IRoleRepository,
    IScopeRepository,
} from '../../../../../src/core/entities/index.ts';
import { isRealmCipherBlob } from '../../../../../src/core/key/index.ts';
import { FakeClientRepository } from '../../entities/client/fake-repository.ts';
import { FakeClientCertificateIdentityRepository } from '../../entities/client-certificate-identity/fake-repository.ts';
import { FakePathRepository } from '../../entities/path/fake-repository.ts';
import { FakeTrustAnchorRepository } from '../../entities/trust-anchor/fake-repository.ts';
import { createFakeRealmCipher } from '../../helpers/realm-cipher.ts';

/**
 * The synchronizer writes attributes straight to the repository, so it is
 * the one client write path that never went through the credential service:
 * a file declaring `secretHashed: true` with a raw secret stored the raw
 * secret under a flag the read gate trusts (plan 105, #3351).
 */
describe('core/provisioning/synchronizer/client', () => {
    let clientRepository: FakeClientRepository;
    let pathRepository: FakePathRepository;
    let roleRepository: MemoryEntityRepository<Role>;
    let clientRoleRepository: MemoryEntityRepository<ClientRole>;
    let certificateIdentityRepository: FakeClientCertificateIdentityRepository;
    let trustAnchorRepository: FakeTrustAnchorRepository;
    let synchronizer: ClientProvisioningSynchronizer;
    const realmId = randomUUID();
    const cipher = createFakeRealmCipher(realmId);
    const synchronizedCapabilities: ClientTokenExchangeCapabilityProvisioningEntity[] = [];

    beforeEach(() => {
        clientRepository = new FakeClientRepository();
        pathRepository = new FakePathRepository();
        roleRepository = new MemoryEntityRepository<Role>();
        clientRoleRepository = new MemoryEntityRepository<ClientRole>();
        certificateIdentityRepository = new FakeClientCertificateIdentityRepository();
        trustAnchorRepository = new FakeTrustAnchorRepository();
        trustAnchorRepository.seed({ name: 'partner-ca', realmId });
        synchronizer = new ClientProvisioningSynchronizer({
            clientRepository,
            pathRepository,
            cipher,
            clientRoleRepository: clientRoleRepository as
                MemoryEntityRepository<ClientRole> & IClientRoleRepository,
            clientPermissionRepository: new MemoryEntityRepository<ClientPermission>() as
                MemoryEntityRepository<ClientPermission> & IClientPermissionRepository,
            clientScopeRepository: new MemoryEntityRepository<ClientScope>() as
                MemoryEntityRepository<ClientScope> & IClientScopeRepository,
            roleRepository: roleRepository as
                MemoryEntityRepository<Role> & IRoleRepository,
            permissionRepository: new MemoryEntityRepository<Permission>() as
                MemoryEntityRepository<Permission> & IPermissionRepository,
            scopeRepository: new MemoryEntityRepository<Scope>() as
                MemoryEntityRepository<Scope> & IScopeRepository,
            roleSynchronizer: {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs) => inputs,
            },
            permissionSynchronizer: {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs) => inputs,
            },
            certificateIdentitySynchronizer: new ClientCertificateIdentityProvisioningSynchronizer({
                repository: certificateIdentityRepository,
                trustAnchorRepository,
            }),
            tokenExchangeCapabilitySynchronizer: {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs) => {
                    synchronizedCapabilities.push(...inputs);

                    return inputs;
                },
            },
        });
        synchronizedCapabilities.length = 0;
    });

    it('should hand declared token exchange capabilities over with the client and its realm', async () => {
        const input = buildInput({});

        input.relations = {
            tokenExchangeCapabilities: [{
                attributes: {
                    audience: 'storage',
                    value: 'bucket',
                    maxAge: 600,
                },
            }],
        };

        await synchronizer.synchronize(input);

        const [stored] = clientRepository.getAll();

        expect(synchronizedCapabilities).toHaveLength(1);
        expect(synchronizedCapabilities[0]!.attributes).toMatchObject({
            audience: 'storage',
            clientId: stored.id,
            realmId,
        });
    });

    function buildIdentityInput(type: `${ProvisioningEntityStrategyType}`, ...trustAnchors: string[]): ClientProvisioningEntity {
        return {
            strategy: { type },
            attributes: { name: 'etl-job', realmId },
            relations: {
                certificateIdentities: trustAnchors.map((trustAnchor) => ({
                    attributes: {
                        trustAnchor,
                        type: 'subject',
                        value: 'CN=etl',
                    },
                })),
            },
        };
    }

    it('a createOnly client gets its identity on the first boot only', async () => {
        const boot = (type: `${ProvisioningEntityStrategyType}`) => synchronizer.synchronize(buildIdentityInput(type, 'partner-ca'));

        await boot(ProvisioningEntityStrategyType.CREATE_ONLY);

        const [identity] = certificateIdentityRepository.getAll();

        expect(identity).toMatchObject({
            clientId: clientRepository.getAll()[0]!.id,
            realmId,
            type: 'subject',
            value: 'CN=etl',
        });

        await certificateIdentityRepository.remove(identity!);
        await boot(ProvisioningEntityStrategyType.CREATE_ONLY);

        expect(certificateIdentityRepository.getAll()).toHaveLength(0);

        await boot(ProvisioningEntityStrategyType.MERGE);

        expect(certificateIdentityRepository.getAll()).toHaveLength(1);
    });

    it('should queue the identities behind the entities, and one that fails costs no other', async () => {
        const deferred: (() => Promise<void>)[] = [];

        await synchronizer.synchronize(
            buildIdentityInput(ProvisioningEntityStrategyType.CREATE_ONLY, 'unknown-ca', 'partner-ca'),
            {
                defer: (task) => {
                    deferred.push(task);
                },
                finalize: () => {},
                trustAnchorUses: new Map(),
            },
        );

        expect(certificateIdentityRepository.getAll()).toHaveLength(0);

        const results = await Promise.allSettled(deferred.map((task) => task()));

        expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
        expect(certificateIdentityRepository.getAll()).toHaveLength(1);
    });

    it('should leave the removals, and what waits for them, to the final step', async () => {
        const declare = (value: string, type: 'createOnly' | 'absent') => ({
            strategy: { type },
            attributes: {
                trustAnchor: 'partner-ca',
                type: 'subject' as const,
                value,
            },
        });
        const build = (name: string, ...certificateIdentities: ReturnType<typeof declare>[]): ClientProvisioningEntity => ({
            strategy: { type: ProvisioningEntityStrategyType.MERGE },
            attributes: { name, realmId },
            relations: { certificateIdentities },
        });

        await synchronizer.synchronize(build('first', declare('CN=etl', 'createOnly')));

        const deferred: (() => Promise<void>)[] = [];
        const final: (() => Promise<void>)[] = [];

        await synchronizer.synchronizeMany(
            [
                build('first', declare('CN=etl', 'absent')),
                build('second', declare('CN=etl', 'createOnly'), declare('CN=backup', 'createOnly')),
            ],
            {
                defer: (task) => {
                    deferred.push(task);
                },
                finalize: (task) => {
                    final.push(task);
                },
                trustAnchorUses: new Map(),
            },
        );

        const { id: first } = (await clientRepository.findOneBy({ name: 'first' }))!;
        const { id: second } = (await clientRepository.findOneBy({ name: 'second' }))!;
        const read = () => certificateIdentityRepository.getAll().map((row) => [row.clientId, row.value]);

        for (const task of deferred) {
            await task();
        }

        expect(read()).toEqual([[first, 'CN=etl'], [second, 'CN=backup']]);

        for (const task of final) {
            await task();
        }

        expect(read()).toEqual([[second, 'CN=backup'], [second, 'CN=etl']]);
    });

    it.each([
        ['subject', 'CN=etl'],
        ['dns', 'etl.example.com'],
        ['uri', 'spiffe://example.org/etl'],
    ] as const)('should move a %s to another client whatever order the file declares them in', async (identityType, value) => {
        const declare = (name: string, type: `${ProvisioningEntityStrategyType}`): ClientProvisioningEntity => ({
            strategy: { type: ProvisioningEntityStrategyType.MERGE },
            attributes: { name, realmId },
            relations: {
                certificateIdentities: [{
                    strategy: { type },
                    attributes: {
                        trustAnchor: 'partner-ca',
                        type: identityType,
                        value,
                    },
                }],
            },
        });

        await synchronizer.synchronize(declare('first', ProvisioningEntityStrategyType.CREATE_ONLY));

        for (const owner of ['second', 'first']) {
            await synchronizer.synchronizeMany(['second', 'first'].map((name) => declare(
                name,
                name === owner ? ProvisioningEntityStrategyType.CREATE_ONLY : ProvisioningEntityStrategyType.ABSENT,
            )));

            const client = await clientRepository.findOneBy({ name: owner });

            expect(certificateIdentityRepository.getAll()).toEqual([expect.objectContaining({
                clientId: client!.id,
                type: identityType,
                value,
            })]);
        }
    });

    it('should still bind the clients saved before one that fails, and remove nothing', async () => {
        const [, stored] = [
            await synchronizer.synchronize(buildIdentityInput(ProvisioningEntityStrategyType.CREATE_ONLY, 'partner-ca')),
            certificateIdentityRepository.getAll()[0]!,
        ];

        await expect(synchronizer.synchronizeMany([
            {
                strategy: { type: ProvisioningEntityStrategyType.MERGE },
                attributes: { name: 'etl-job', realmId },
                relations: {
                    certificateIdentities: [
                        {
                            strategy: { type: 'absent' },
                            attributes: {
                                trustAnchor: 'partner-ca',
                                type: 'subject',
                                value: 'CN=etl',
                            },
                        },
                        {
                            attributes: {
                                trustAnchor: 'partner-ca',
                                type: 'subject',
                                value: 'CN=backup',
                            },
                        },
                    ],
                },
            },
            buildInput({
                secret: 'raw',
                secretHashed: true,
                secretEncrypted: true,
            }),
        ])).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

        expect(certificateIdentityRepository.getAll()).toEqual([stored, expect.objectContaining({ type: 'subject', value: 'CN=backup' })]);
    });

    it('should reach the capabilities of a createOnly client that already exists', async () => {
        await synchronizer.synchronize(buildInput({}));

        const input = buildInput({});

        input.strategy = { type: ProvisioningEntityStrategyType.CREATE_ONLY };
        input.relations = {
            tokenExchangeCapabilities: [{
                attributes: {
                    audience: 'storage',
                    value: 'bucket',
                    maxAge: 600,
                },
            }],
        };

        await synchronizer.synchronize(input);

        expect(synchronizedCapabilities).toHaveLength(1);
    });

    function buildInput(attributes: Record<string, any>): ClientProvisioningEntity {
        return {
            strategy: { type: ProvisioningEntityStrategyType.MERGE },
            attributes: {
                name: 'gitops',
                realmId,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
                ...attributes,
            },
        } as ClientProvisioningEntity;
    }

    it('should hash a raw secret the file declares as hashed', async () => {
        await synchronizer.synchronize(buildInput({ secret: 'raw-secret', secretHashed: true }));

        const [stored] = clientRepository.getAll();

        expect(stored.secretHashed).toBe(true);
        expect(stored.secret).not.toEqual('raw-secret');
        expect(isBCryptHash(stored.secret!)).toBe(true);
    });

    it('should keep a pre-hashed secret verbatim (a file need not hold plaintext)', async () => {
        const hashed = await hash('raw-secret');

        await synchronizer.synchronize(buildInput({ secret: hashed, secretHashed: true }));

        const [stored] = clientRepository.getAll();

        expect(stored.secret).toEqual(hashed);
    });

    it('should re-hash a raw secret merged onto an existing hashed client', async () => {
        const existing = clientRepository.seed({
            name: 'gitops',
            realmId,
            authMethod: 'secret',
            tokenBindingMethod: 'none',
            secret: await hash('old'),
            secretHashed: true,
        });

        await synchronizer.synchronize(buildInput({ secret: 'rotated-raw', secretHashed: true }));

        const stored = await clientRepository.findOneBy({ id: existing.id });

        expect(stored!.secret).not.toEqual('rotated-raw');
        expect(isBCryptHash(stored!.secret!)).toBe(true);
    });

    it('should store a plain secret verbatim', async () => {
        await synchronizer.synchronize(buildInput({ secret: 'plain', secretHashed: false }));

        const [stored] = clientRepository.getAll();

        expect(stored.secret).toEqual('plain');
    });

    it('should encrypt a raw secret the file declares as encrypted', async () => {
        await synchronizer.synchronize(buildInput({ secret: 'raw-secret', secretEncrypted: true }));

        const [stored] = clientRepository.getAll();

        expect(stored.secretEncrypted).toBe(true);
        expect(isRealmCipherBlob(stored.secret!)).toBe(true);
        expect(await cipher.decrypt(stored.secret!, realmId)).toEqual('raw-secret');
    });

    it('should keep a value that already is a cipher blob verbatim', async () => {
        const blob = await cipher.encrypt('raw-secret', realmId);

        await synchronizer.synchronize(buildInput({ secret: blob, secretEncrypted: true }));

        const [stored] = clientRepository.getAll();

        expect(stored.secret).toEqual(blob);
    });

    it('should refuse hashed and encrypted at once', async () => {
        await expect(
            synchronizer.synchronize(buildInput({
                secret: 'raw',
                secretHashed: true,
                secretEncrypted: true,
            })),
        ).rejects.toMatchObject({ code: ErrorCode.BAD_REQUEST });

        expect(clientRepository.getAll()).toHaveLength(0);
    });
    // #3632: declaring the folder is the ask, so it rides a selective merge
    it('should refile an existing client under a selective merge', async () => {
        const existing = clientRepository.seed({
            name: 'gitops',
            realmId,
            authMethod: 'none',
            displayName: 'GitOps',
        });

        await synchronizer.synchronize({
            ...buildInput({ authMethod: 'none', displayName: 'GitOps 2' }),
            strategy: { type: ProvisioningEntityStrategyType.MERGE, attributes: ['displayName'] },
            relations: { path: 'ci' },
        } as ClientProvisioningEntity);

        const folder = await pathRepository.findOneBy({ realmId, path: 'ci' });
        const stored = await clientRepository.findOneBy({ id: existing.id });

        expect(stored!.displayName).toEqual('GitOps 2');
        expect(stored!.pathId).toEqual(folder!.id);
    });

    it('should create no folder for an existing client under createOnly', async () => {
        const existing = clientRepository.seed({
            name: 'gitops',
            realmId,
            authMethod: 'none',
        });

        await synchronizer.synchronize({
            ...buildInput({ authMethod: 'none' }),
            strategy: { type: ProvisioningEntityStrategyType.CREATE_ONLY },
            relations: { path: 'ci/deploy' },
        } as ClientProvisioningEntity);

        expect(pathRepository.getAll()).toHaveLength(0);

        const stored = await clientRepository.findOneBy({ id: existing.id });

        expect(stored!.pathId ?? null).toBeNull();
    });

    it('should bind no role to an existing client under createOnly', async () => {
        roleRepository.seed({
            name: 'admin',
            realmId: null,
            clientId: null,
        });
        clientRepository.seed({
            name: 'gitops',
            realmId,
            authMethod: 'none',
        });

        await synchronizer.synchronize({
            ...buildInput({ authMethod: 'none' }),
            strategy: { type: ProvisioningEntityStrategyType.CREATE_ONLY },
            relations: { globalRoles: ['*'] },
        } as ClientProvisioningEntity);

        expect(clientRoleRepository.getAll()).toHaveLength(0);
    });

    it('should bind the declared role to a client it creates', async () => {
        const role = roleRepository.seed({
            name: 'admin',
            realmId: null,
            clientId: null,
        });

        await synchronizer.synchronize({
            ...buildInput({ authMethod: 'none' }),
            strategy: { type: ProvisioningEntityStrategyType.CREATE_ONLY },
            relations: { globalRoles: ['*'] },
        } as ClientProvisioningEntity);

        const stored = await clientRepository.findOneBy({ name: 'gitops', realmId });

        expect(clientRoleRepository.getAll()).toEqual([
            expect.objectContaining({ clientId: stored!.id, roleId: role.id }),
        ]);
    });

    it('should bind the declared role to an existing built-in client under createOnly', async () => {
        const role = roleRepository.seed({
            name: 'admin',
            realmId: null,
            clientId: null,
        });
        const existing = clientRepository.seed({
            name: 'admin-console',
            realmId,
            authMethod: 'none',
            builtIn: true,
        });

        await synchronizer.synchronize({
            ...buildInput({ name: 'admin-console', authMethod: 'none' }),
            strategy: { type: ProvisioningEntityStrategyType.CREATE_ONLY },
            relations: { globalRoles: ['*'] },
        } as ClientProvisioningEntity);

        expect(clientRoleRepository.getAll()).toEqual([
            expect.objectContaining({ clientId: existing.id, roleId: role.id }),
        ]);
    });

    it('synchronizes the client\'s policies before its permissions and attaches them', async () => {
        const order: string[] = [];
        const policies: any[] = [];

        const owned = new ClientProvisioningSynchronizer({
            clientRepository,
            clientRoleRepository: clientRoleRepository as
                MemoryEntityRepository<ClientRole> & IClientRoleRepository,
            clientPermissionRepository: new MemoryEntityRepository<ClientPermission>() as
                MemoryEntityRepository<ClientPermission> & IClientPermissionRepository,
            clientScopeRepository: new MemoryEntityRepository<ClientScope>() as
                MemoryEntityRepository<ClientScope> & IClientScopeRepository,
            roleRepository: roleRepository as MemoryEntityRepository<Role> & IRoleRepository,
            permissionRepository: new MemoryEntityRepository<Permission>() as
                MemoryEntityRepository<Permission> & IPermissionRepository,
            scopeRepository: new MemoryEntityRepository<Scope>() as
                MemoryEntityRepository<Scope> & IScopeRepository,
            roleSynchronizer: {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs) => inputs,
            },
            permissionSynchronizer: {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs) => {
                    order.push('permissions');

                    return inputs;
                },
            },
            policySynchronizer: {
                synchronizeOwned: async (inputs) => {
                    order.push('policies');
                    policies.push(...inputs);

                    return inputs;
                },
            },
            certificateIdentitySynchronizer: new ClientCertificateIdentityProvisioningSynchronizer({
                repository: certificateIdentityRepository,
                trustAnchorRepository,
            }),
            tokenExchangeCapabilitySynchronizer: {
                synchronize: async (input) => input,
                synchronizeMany: async (inputs) => inputs,
            },
        });

        const input = buildInput({});

        input.relations = {
            policies: [{ attributes: { name: 'gate', type: 'composite' } }],
            permissions: [{ attributes: { name: 'p' }, relations: { policies: ['gate'] } }],
        };

        await owned.synchronize(input);

        const [stored] = clientRepository.getAll();

        expect(order).toEqual(['policies', 'permissions']);
        expect(policies[0].attributes).toMatchObject({
            name: 'gate',
            clientId: stored.id,
            realmId,
        });
    });
});
