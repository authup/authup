/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { inspect } from 'node:util';
import { BuiltInPolicyType, SystemPolicyName } from '@authup/access';
import type { CompositePolicy } from '@authup/access';
import { DecisionStrategy, isBCryptHash } from '@authup/kit';
import type {

    Client,
    ClientScope,
    ClientTokenExchangeCapability,
    Event,
    Permission,
    PermissionPolicy,
    Realm,
    Role,
    RolePermission,
} from '@authup/core-kit';
import {
    CLIENT_ACCOUNT_CONSOLE_NAME,
    CLIENT_ADMIN_CONSOLE_NAME,
    ClientAuthMethod,
    ClientTokenBindingMethod,
    EntityType,
    EventScope,
    REALM_MASTER_NAME,
    ROLE_CLIENT_ADMIN_NAME,
    buildClientCertificateURI,
} from '@authup/core-kit';
import type { DataSource, Repository } from 'typeorm';
import {
    In,
    IsNull,
    Like,
    QueryFailedError,
    UpdateQueryBuilder,
} from 'typeorm';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { FakeIdentityResolver } from '../core/helpers/index.ts';
import {
    CacheModule,
    ClientCertificateIdentityEntity,
    ClientEntity,
    ClientPermissionEntity,
    ClientRoleEntity,
    ClientScopeEntity,
    ClientTokenExchangeCapabilityEntity,
    ConfigInjectionKey,
    ConfigModule,
    DefaultProvisioningSource,
    EventEntity,
    FileProvisioningSource,
    IdentityInjectionKey,
    IdentityModule,
    LoggerInjectionKey,
    LoggerModule,
    PathEntity,
    PermissionEntity,
    PermissionPolicyEntity,
    PolicyEntity,
    ProvisionerModule,
    RealmEntity,
    RoleEntity,
    RolePermissionEntity,
    TrustAnchorEntity,
    UserEntity,
    UserRoleEntity,
} from '../../../src/index.ts';
import { X509Certificate } from '@peculiar/x509';
import { Container } from 'eldin';
import type { IContainer } from 'eldin';
import { ClientCertificateValidator } from '../../../src/core/client-certificate/index.ts';
import {
    PermissionProvisioningSynchronizer,
    PolicyProvisioningSynchronizer,
    SYSTEM_CLIENT_SCOPE_NAMES,
    UserAuthenticator,
    UserCredentialsService,
} from '../../../src/core/index.ts';
import type { ClientProvisioningEntity } from '../../../src/core/provisioning/entities/client/index.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../../src/core/provisioning/entities/client-certificate-identity/index.ts';
import type { RealmProvisioningEntity, RealmProvisioningRelations } from '../../../src/core/provisioning/entities/realm/index.ts';
import type { UserProvisioningEntity } from '../../../src/core/provisioning/entities/user/index.ts';
import type { PolicyProvisioningEntity } from '../../../src/core/provisioning/entities/policy/index.ts';
import { ProvisioningEntityStrategyType } from '../../../src/core/provisioning/strategy/index.ts';
import { PolicyRepository } from '../../../src/app/modules/database/repositories/policy/index.ts';
import {
    ClientCertificateIdentityRepositoryAdapter,
    PermissionPolicyRepositoryAdapter,
    PolicyRepositoryAdapter,
    TrustAnchorRepositoryAdapter,
} from '../../../src/app/modules/database/repositories/index.ts';
import { hashPlaintextUserPasswords } from '../../../src/app/modules/database/repositories/user/index.ts';
import { DatabaseInjectionKey } from '../../../src/app/modules/database/index.ts';
import { ProvisioningInjectionKey } from '../../../src/app/modules/provisioning/index.ts';
import { createTestDatabaseModuleForSuite } from '../../app/index.ts';

describe('app/modules/provisioning', () => {
    let di: IContainer;
    let dataSource: DataSource;
    let policyRepositoryAdapter: PolicyRepositoryAdapter;

    const config = new ConfigModule();
    const logger = new LoggerModule();
    const cache = new CacheModule();
    const database = createTestDatabaseModuleForSuite();

    const assignDefaultPolicy = () => (new ProvisionerModule() as unknown as {
        assignDefaultPolicy(dataSource: DataSource, policyRepository: PolicyRepositoryAdapter): Promise<void>
    }).assignDefaultPolicy(dataSource, policyRepositoryAdapter);

    beforeAll(async () => {
        di = new Container();

        await config.setup(di);
        await logger.setup(di);
        await cache.setup(di);
        await database.setup(di);

        dataSource = di.resolve(DatabaseInjectionKey.DataSource);

        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);

        policyRepositoryAdapter = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(dataSource),
            realmRepository,
        });
    });

    afterAll(async () => {
        await database.teardown(di);
    });

    // ---------------------------------------------------------------
    // File provisioning source
    // ---------------------------------------------------------------

    // The raw ValidupError message is the generic "Property <path> is invalid"
    // and names neither the file nor the reason, so a bad entry in one of
    // several mounted files aborted the boot with nothing to act on.
    it('should name the file and the issues when a provisioning file is invalid', async () => {
        const source = new FileProvisioningSource({ cwd: 'test/data/sources-invalid' });

        await expect(source.load()).rejects.toThrow(/client-name\.yaml/);
        await expect(source.load()).rejects.toThrow(
            /realms\[0]\.relations\.clients\[0]\.attributes\.name/,
        );
    });

    it('should print one line per issue when a provisioning file holds several', async () => {
        const source = new FileProvisioningSource({ cwd: 'test/data/sources-invalid-many' });
        const error = await source.load().then(() => undefined, (e: Error) => e);

        expect(error?.message.split('\n').slice(1)).toEqual([
            '  policies[0].children[0].attributes.name: Too small: expected string to have >=3 characters',
            '  policies[1].children: A composite policy must define at least one child policy.',
            '  roles[0].attributes.name: Too small: expected string to have >=3 characters',
        ]);
    });

    it('should provision system.client_owned and the client_admin role bound to it', async () => {
        const policy = await policyRepositoryAdapter.findOneByName(SystemPolicyName.CLIENT_OWNED);

        expect(policy?.type).toBe(BuiltInPolicyType.CLIENT_MATCH);
        expect(policy?.builtIn).toBe(true);

        const roleRepository = di.resolve<Repository<Role>>(RoleEntity);
        const role = await roleRepository.findOneBy({ name: ROLE_CLIENT_ADMIN_NAME, realmId: IsNull() });

        expect(role?.builtIn).toBe(true);

        const bindings = await di.resolve<Repository<RolePermission>>(RolePermissionEntity)
            .findBy({ roleId: role!.id });

        expect(bindings).toHaveLength(28);
        expect(bindings.every((b) => b.policyId === policy!.id && b.realmScope === 'own')).toBe(true);
    });

    it('should load provisioning data', async () => {
        const source = new FileProvisioningSource({ cwd: 'test/data/sources' });
        const output = await source.load();

        expect(output.policies).toHaveLength(1);
        expect(output.roles).toHaveLength(2);
        expect(output.permissions).toHaveLength(1);
        expect(output.scopes).toHaveLength(1);
        expect(output.realms).toHaveLength(1);

        // validated output preserves provisioning-only fields and relations
        expect(output.policies![0].attributes.builtIn).toBe(true);
        expect(output.roles![1].attributes.builtIn).toBe(true);
        expect(output.permissions![0].relations?.policies).toEqual(['file-policy']);

        const [realm] = output.realms!;

        expect(realm.relations).toBeDefined();
        expect(realm.relations?.roles).toHaveLength(2);
        expect(realm.relations?.permissions).toHaveLength(1);
        expect(realm.relations?.users).toHaveLength(1);
        expect(realm.relations?.clients).toHaveLength(1);
    });

    it('should load provisioning data from yaml and json files', async () => {
        // locter returns json/yaml parsed content directly (no `.default` wrapper),
        // unlike js/ts module files — the source must handle both, otherwise these
        // files validate to nothing and are silently skipped.
        const source = new FileProvisioningSource({ cwd: 'test/data/sources-data' });
        const output = await source.load();

        expect(output.permissions).toHaveLength(1);
        expect(output.permissions![0].attributes.name).toBe('yaml_permission');

        expect(output.roles).toHaveLength(1);
        expect(output.roles![0].attributes.name).toBe('yaml_role');
        expect(output.roles![0].relations?.globalPermissions).toEqual(['yaml_permission']);

        expect(output.scopes).toHaveLength(1);
        expect(output.scopes![0].attributes.name).toBe('json_scope');
    });

    it('should synchronize provisioning data', async () => {
        const provisioning = new ProvisionerModule([
            new FileProvisioningSource({ cwd: 'test/data/sources' }),
        ]);

        await provisioning.setup(di);

        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const roleRepository = di.resolve<Repository<Role>>(RoleEntity);

        const realm = await realmRepository.findOneBy({ name: 'foo' });

        expect(realm).toBeDefined();

        const roles = await roleRepository.findBy({ name: 'foo' });

        expect(roles).toHaveLength(2);

        const builtInRole = await roleRepository.findOneBy({ name: 'bar', realmId: IsNull() });

        expect(builtInRole?.builtIn).toBe(true);

        const filePolicy = await policyRepositoryAdapter.findOneByName('file-policy');

        expect(filePolicy).toBeDefined();
        expect(filePolicy?.builtIn).toBe(true);

        const permissionRepository = di.resolve<Repository<Permission>>(PermissionEntity);
        const permission = await permissionRepository.findOneBy({ name: 'foo', realmId: IsNull() });

        expect(permission).toBeDefined();

        const permissionPolicyRepository = di.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity);
        const junction = await permissionPolicyRepository.findOneBy({
            permissionId: permission!.id,
            policyId: filePolicy!.id,
        });

        expect(junction).toBeDefined();

        // The junction is the only source /authorize resolves client scopes
        // from, so a declared scope that never reaches it is not granted at
        // all (#3347). The fixture client declares one global and one realm
        // scope, and realm scopes must synchronize before the realm's clients
        // for the latter to resolve.
        const clientRepository = di.resolve<Repository<Client>>(ClientEntity);
        const clientScopeRepository = di.resolve<Repository<ClientScope>>(ClientScopeEntity);

        const client = await clientRepository.findOneBy({
            name: 'foo',
            realmId: realm!.id,
        });

        const clientScopes = await clientScopeRepository.find({
            where: { clientId: client!.id },
            relations: { scope: true },
        });

        expect(clientScopes.map((row) => row.scope.name).sort()).toEqual(['foo', 'realm-scope']);
    });

    it('should provision the token exchange capabilities of a file once', async () => {
        const boot = () => new ProvisionerModule([
            new FileProvisioningSource({ cwd: 'test/data/sources-token-exchange' }),
        ]).setup(di);

        await boot();
        await boot();

        const realm = await di.resolve<Repository<Realm>>(RealmEntity).findOneBy({ name: 'token-exchange' });
        const client = await di.resolve<Repository<Client>>(ClientEntity).findOneBy({
            name: 'delegating-client',
            realmId: realm!.id,
        });
        const capabilities = await di
            .resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity)
            .findBy({ clientId: client!.id });

        expect(client!.grantTypes).toEqual('urn:ietf:params:oauth:grant-type:token-exchange');
        expect(capabilities).toHaveLength(1);
        expect(capabilities[0]).toMatchObject({
            audience: 'storage',
            value: 'bucket:read bucket-file',
            maxAge: 600,
            realmScope: 'any',
            realmId: realm!.id,
        });
    });

    it('should provision global folders and file rows in folders, and change nothing on the next boot', async () => {
        const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'authup-folders-'));
        const boot = () => new ProvisionerModule([new FileProvisioningSource({ cwd })]).setup(di);

        try {
            await fs.writeFile(path.join(cwd, 'folders.json'), JSON.stringify({
                paths: [{ attributes: { path: 'folders-forum', displayName: 'Forum' } }],
                policies: [{
                    attributes: { name: 'folders-gate', type: BuiltInPolicyType.IDENTITY },
                    relations: { path: 'folders-forum/policies' },
                }],
                roles: [{
                    strategy: { type: ProvisioningEntityStrategyType.MERGE },
                    attributes: { name: 'folders-ops' },
                    relations: { path: 'folders-forum' },
                }],
                realms: [{
                    attributes: { name: 'folders' },
                    relations: {
                        paths: [{ attributes: { path: 'folders-forum', displayName: 'Realm Forum' } }],
                        clients: [{
                            strategy: { type: ProvisioningEntityStrategyType.MERGE },
                            attributes: { name: 'folders-app' },
                            relations: {
                                globalPath: 'folders-forum',
                                roles: [{
                                    strategy: { type: ProvisioningEntityStrategyType.MERGE },
                                    attributes: { name: 'folders-mod' },
                                    relations: { path: 'folders-forum' },
                                }],
                            },
                        }],
                    },
                }],
            }));

            const read = async () => {
                const where = { name: Like('folders-%') };

                return {
                    paths: await dataSource.getRepository(PathEntity).find({
                        where: { path: Like('folders-forum%') },
                        order: { id: 'ASC' },
                    }),
                    policies: await dataSource.getRepository(PolicyEntity).find({ where, relations: { path: true } }),
                    roles: await dataSource.getRepository(RoleEntity).find({
                        where,
                        relations: { path: true },
                        order: { name: 'ASC' },
                    }),
                    clients: await dataSource.getRepository(ClientEntity).find({ where, relations: { path: true } }),
                    events: await dataSource.getRepository<Event>(EventEntity).countBy({
                        scope: EventScope.ENTITY,
                        refType: In([
                            EntityType.PATH,
                            EntityType.POLICY,
                            EntityType.ROLE,
                            EntityType.CLIENT,
                        ]),
                    }),
                };
            };

            // a folder of another realm already holds the path of the global one
            const other = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: REALM_MASTER_NAME });

            await dataSource.getRepository(PathEntity).save({
                name: 'folders-forum',
                path: 'folders-forum',
                realmId: other.id,
            });

            await boot();

            const first = await read();
            const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: 'folders' });

            expect(first.paths.map((row) => [row.path, row.realmId, row.displayName])).toEqual([
                ['folders-forum', other.id, null],
                ['folders-forum', null, 'Forum'],
                ['folders-forum/policies', null, null],
                ['folders-forum', realm.id, 'Realm Forum'],
            ]);
            expect(first.policies.map((row) => row.path)).toEqual([
                expect.objectContaining({ path: 'folders-forum/policies', realmId: null }),
            ]);
            expect(first.roles.map((row) => [row.name, row.path!.path, row.path!.realmId])).toEqual([
                ['folders-mod', 'folders-forum', realm.id],
                ['folders-ops', 'folders-forum', null],
            ]);
            expect(first.clients.map((row) => row.path)).toEqual([
                expect.objectContaining({ path: 'folders-forum', realmId: null }),
            ]);

            await boot();

            expect(await read()).toEqual(first);
        } finally {
            await fs.rm(cwd, { recursive: true });
        }
    });

    it('should provision the trust anchor and the certificate identity of a file once', async () => {
        const boot = () => new ProvisionerModule([
            new FileProvisioningSource({ cwd: 'test/data/sources-certificate-identity' }),
        ]).setup(di);

        await boot();
        await boot();

        const realm = await di.resolve<Repository<Realm>>(RealmEntity).findOneByOrFail({ name: 'certificate-identity' });
        const client = await di.resolve<Repository<Client>>(ClientEntity).findOneByOrFail({ name: 'etl-job', realmId: realm.id });
        const trustAnchors = await dataSource.getRepository(TrustAnchorEntity).findBy({ realmId: realm.id });
        const identities = await dataSource.getRepository(ClientCertificateIdentityEntity).findBy({ realmId: realm.id });

        expect(client.authMethod).toEqual(ClientAuthMethod.TLS);
        expect(trustAnchors).toEqual([expect.objectContaining({ name: 'partner-ca', enabled: true })]);
        expect(identities).toEqual([expect.objectContaining({
            clientId: client.id,
            trustAnchorId: trustAnchors[0]!.id,
            type: 'subject',
            value: 'CN=etl, O=Example',
        })]);
    });

    it('should provision one identity of each type and keep the old one while the URI of another client fails', async () => {
        const realmName = `types-${randomUUID().slice(0, 8)}`;
        const certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');
        const identify = (
            type: ClientCertificateIdentityProvisioningEntity['attributes']['type'],
            value: string,
            strategy: 'createOnly' | 'absent' = 'createOnly',
        ): ClientCertificateIdentityProvisioningEntity => ({
            strategy: { type: strategy },
            attributes: {
                trustAnchor: 'partner-ca',
                type,
                value,
            },
        });
        const boot = (...certificateIdentities: ClientCertificateIdentityProvisioningEntity[]) => new ProvisionerModule([{
            load: async () => ({
                realms: [{
                    attributes: { name: realmName },
                    relations: {
                        trustAnchors: [{ attributes: { name: 'partner-ca', certificate } }],
                        clients: [{
                            strategy: { type: 'merge' },
                            attributes: { name: 'etl-job' },
                            relations: { certificateIdentities },
                        }],
                    },
                }],
            }),
        }]).setup(di);

        await boot(
            identify('subject', 'CN=etl,O=Example'),
            identify('dns', 'ETL.example.com'),
            identify('uri', 'spiffe://example.org/Etl'),
        );

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
        const client = await dataSource.getRepository(ClientEntity).findOneByOrFail({ name: 'etl-job', realmId: realm.id });
        const read = async () => (await dataSource.getRepository(ClientCertificateIdentityEntity).findBy({ realmId: realm.id }))
            .map((row) => `${row.type} ${row.value}`)
            .sort();
        const stored = ['dns etl.example.com', 'subject CN=etl, O=Example', 'uri spiffe://example.org/Etl'];

        expect(await read()).toEqual(stored);

        await expect(boot(
            identify('dns', 'etl.example.com', 'absent'),
            identify('uri', buildClientCertificateURI(randomUUID())),
        )).rejects.toThrow(buildClientCertificateURI(client.id));
        expect(await read()).toEqual(stored);

        await boot(
            identify('dns', 'etl.example.com', 'absent'),
            identify('uri', buildClientCertificateURI(client.id)),
        );
        expect(await read()).toEqual([...stored.slice(1), `uri ${buildClientCertificateURI(client.id)}`]);
    });

    it('should replace the trust anchor of an identity in one pass, and keep one that is still used', async () => {
        const realmName = `ca-change-${randomUUID().slice(0, 8)}`;
        const certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');
        const boot = (relations: RealmProvisioningRelations) => new ProvisionerModule([
            { load: async () => ({ realms: [{ attributes: { name: realmName }, relations }] }) },
        ]).setup(di);
        const identify = (trustAnchor: string, type: 'createOnly' | 'absent' = 'createOnly') => ({
            strategy: { type },
            attributes: {
                trustAnchor,
                type: 'subject' as const,
                value: 'CN=etl',
            },
        });

        await boot({
            trustAnchors: [{ attributes: { name: 'old-ca', certificate } }],
            clients: [{ attributes: { name: 'etl-job' }, relations: { certificateIdentities: [identify('old-ca')] } }],
        });

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
        const readAnchors = async () => (await dataSource.getRepository(TrustAnchorEntity).findBy({ realmId: realm.id }))
            .map((row) => row.name);
        const client = await dataSource.getRepository(ClientEntity).findOneByOrFail({ name: 'etl-job', realmId: realm.id });
        const expectIdentityOn = async (trustAnchor: string) => {
            const { id } = await dataSource.getRepository(TrustAnchorEntity).findOneByOrFail({ name: trustAnchor, realmId: realm.id });

            expect(await dataSource.getRepository(ClientCertificateIdentityEntity).findBy({ realmId: realm.id }))
                .toEqual([expect.objectContaining({
                    clientId: client.id,
                    trustAnchorId: id,
                    type: 'subject',
                    value: 'CN=etl',
                })]);
        };

        await expect(boot({ trustAnchors: [{ strategy: { type: 'absent' }, attributes: { name: 'old-ca' } }] }))
            .rejects.toThrow(/'old-ca'.*in use/);
        expect(await readAnchors()).toEqual(['old-ca']);
        await expectIdentityOn('old-ca');

        const change = () => boot({
            trustAnchors: [
                { strategy: { type: 'absent' }, attributes: { name: 'old-ca' } },
                { attributes: { name: 'new-ca', certificate } },
            ],
            clients: [{
                strategy: { type: 'merge' },
                attributes: { name: 'etl-job' },
                relations: { certificateIdentities: [identify('old-ca', 'absent'), identify('new-ca')] },
            }],
        });

        await change();
        await change();

        expect(await readAnchors()).toEqual(['new-ca']);
        await expectIdentityOn('new-ca');
    });

    it('should keep the old CA usable when a CA change fails, and complete it with the corrected file', async () => {
        const realmName = `ca-typo-${randomUUID().slice(0, 8)}`;
        const certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');
        const boot = (relations: RealmProvisioningRelations) => new ProvisionerModule([
            { load: async () => ({ realms: [{ attributes: { name: realmName }, relations }] }) },
        ]).setup(di);
        const change = (trustAnchor: string) => boot({
            trustAnchors: [
                { strategy: { type: 'absent' }, attributes: { name: 'old-ca' } },
                { attributes: { name: 'new-ca', certificate } },
            ],
            clients: [{
                strategy: { type: 'merge' },
                attributes: { name: 'etl-job' },
                relations: {
                    certificateIdentities: [
                        {
                            strategy: { type: 'absent' },
                            attributes: {
                                trustAnchor: 'old-ca',
                                type: 'subject',
                                value: 'CN=etl',
                            },
                        },
                        {
                            attributes: {
                                trustAnchor,
                                type: 'subject',
                                value: 'CN=etl',
                            },
                        },
                    ],
                },
            }],
        });

        await boot({
            trustAnchors: [{ attributes: { name: 'old-ca', certificate } }],
            clients: [{
                attributes: { name: 'etl-job' },
                relations: {
                    certificateIdentities: [{
                        attributes: {
                            trustAnchor: 'old-ca',
                            type: 'subject',
                            value: 'CN=etl',
                        },
                    }],
                },
            }],
        });

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
        const read = async () => ({
            anchors: (await dataSource.getRepository(TrustAnchorEntity).findBy({ realmId: realm.id, enabled: true }))
                .map((row) => row.name).sort(),
            identities: (await dataSource.getRepository(ClientCertificateIdentityEntity).find({
                where: { realmId: realm.id },
                relations: { trustAnchor: true },
            })).map((row) => row.trustAnchor.name),
        });

        await expect(change('new-caa')).rejects.toThrow(/'new-caa'/);
        expect(await read()).toEqual({ anchors: ['new-ca', 'old-ca'], identities: ['old-ca'] });

        await change('new-ca');
        expect(await read()).toEqual({ anchors: ['new-ca'], identities: ['new-ca'] });
    });

    it.each([
        ['a user', { users: [{ attributes: {} }] }],
        ['a role binding', {
            roles: [{
                attributes: { name: 'ops' },
                relations: { globalPermissions: [undefined as unknown as string] },
            }],
        }],
    ] satisfies [string, RealmProvisioningRelations][])('should keep the old identity and CA when %s fails', async (_label, failing) => {
        const realmName = `ca-failing-${randomUUID().slice(0, 8)}`;
        const subject = 'CN=Authup-mTLS-Direct-Client';
        const read = (name: string) => fs.readFile(`test/data/certificates/${name}.pem`, 'utf8');
        const [oldCertificate, newCertificate, leaf] = await Promise.all(['certificate', 'secondary-certificate', 'client-direct-leaf'].map(read));
        const boot = (relations: RealmProvisioningRelations) => new ProvisionerModule([
            { load: async () => ({ realms: [{ attributes: { name: realmName }, relations: structuredClone(relations) }] }) },
        ]).setup(di);
        const change: RealmProvisioningRelations = {
            trustAnchors: [
                { strategy: { type: 'absent' }, attributes: { name: 'old-ca' } },
                { attributes: { name: 'new-ca', certificate: newCertificate } },
            ],
            clients: [{
                strategy: { type: 'merge' },
                attributes: { name: 'etl-job' },
                relations: {
                    certificateIdentities: [
                        {
                            strategy: { type: 'absent' },
                            attributes: {
                                trustAnchor: 'old-ca',
                                type: 'subject',
                                value: subject,
                            },
                        },
                        {
                            attributes: {
                                trustAnchor: 'new-ca',
                                type: 'subject',
                                value: subject,
                            },
                        },
                    ],
                },
            }],
        };

        await boot({
            trustAnchors: [{ attributes: { name: 'old-ca', certificate: oldCertificate } }],
            clients: [{
                attributes: { name: 'etl-job', authMethod: ClientAuthMethod.TLS },
                relations: {
                    certificateIdentities: [{
                        attributes: {
                            trustAnchor: 'old-ca',
                            type: 'subject',
                            value: subject,
                        },
                    }],
                },
            }],
        });

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
        const client = await dataSource.getRepository(ClientEntity).findOneByOrFail({ name: 'etl-job', realmId: realm.id });
        const certificate = new X509Certificate(leaf!);
        const signIn = () => new ClientCertificateValidator({
            trustAnchorRepository: new TrustAnchorRepositoryAdapter(dataSource),
            identityRepository: new ClientCertificateIdentityRepositoryAdapter(di.resolve(ClientCertificateIdentityEntity)),
            identityResolver: new FakeIdentityResolver(),
        }).validateForAuthentication(client, {
            certificate,
            chain: [],
            thumbprint: '',
        });
        const countAnchors = () => dataSource.getRepository(TrustAnchorEntity).countBy({ realmId: realm.id });

        await expect(boot({ ...change, ...failing })).rejects.toThrow();
        expect(await dataSource.getRepository(ClientCertificateIdentityEntity).countBy({ clientId: client.id })).toEqual(2);
        await expect(signIn()).resolves.toBeUndefined();
        expect(await countAnchors()).toEqual(2);

        await boot(change);
        await expect(signIn()).rejects.toThrow();

        const anchors = await dataSource.getRepository(TrustAnchorEntity).findBy({ realmId: realm.id });

        expect(anchors.map((row) => row.name)).toEqual(['new-ca']);
        expect(await dataSource.getRepository(ClientCertificateIdentityEntity).findBy({ realmId: realm.id }))
            .toEqual([expect.objectContaining({
                clientId: client.id,
                trustAnchorId: anchors[0]!.id,
                type: 'subject',
                value: subject,
            })]);
    });

    it('should refuse an identity declared both absent and present before anything is synchronized', async () => {
        const realmName = `contradiction-${randomUUID().slice(0, 8)}`;
        const declare = (value: string, type: 'absent' | 'merge', identityType: 'subject' | 'dns' = 'subject') => ({
            strategy: { type },
            attributes: {
                trustAnchor: 'partner-ca',
                type: identityType,
                value,
            },
        });
        const clientName = `etl-${randomUUID().slice(0, 8)}`;
        const build = (name: string, ...certificateIdentities: ClientCertificateIdentityProvisioningEntity[]) => ({
            load: async () => ({
                realms: [{
                    attributes: { name },
                    relations: {
                        clients: [{
                            strategy: { type: 'merge' as const },
                            attributes: { name: clientName },
                            relations: { certificateIdentities },
                        }],
                    },
                }],
            }),
        });
        const expectNothingWritten = async () => {
            expect(await dataSource.getRepository(RealmEntity).countBy({ name: realmName })).toEqual(0);
            expect(await dataSource.getRepository(ClientEntity).countBy({ name: clientName })).toEqual(0);
        };

        for (const name of [realmName, '*']) {
            await expect(new ProvisionerModule([
                build(name, declare('CN=etl, O=Example', 'absent'), declare('CN=etl,O=Example', 'merge')),
            ]).setup(di)).rejects.toThrow(new RegExp(`'partner-ca'.*'CN=etl, O=Example'.*'${clientName}'`));
            await expectNothingWritten();
        }

        await expect(new ProvisionerModule([
            build(realmName, declare('ETL.example.com.', 'absent', 'dns'), declare('etl.example.com', 'merge', 'dns')),
        ]).setup(di)).rejects.toThrow(/dns 'etl.example.com'/);
        await expectNothingWritten();

        const certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');
        const anchorSource = {
            load: async () => ({
                realms: [{
                    attributes: { name: realmName },
                    relations: { trustAnchors: [{ attributes: { name: 'partner-ca', certificate } }] },
                }],
            }),
        };
        const present = build(realmName, declare('CN=etl, O=Example', 'merge'));

        await new ProvisionerModule([anchorSource, present]).setup(di);

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
        const count = () => dataSource.getRepository(ClientCertificateIdentityEntity).countBy({ realmId: realm.id });

        expect(await count()).toEqual(1);

        // in two files the later one wins, as everywhere
        await new ProvisionerModule([present, build(realmName, declare('CN=etl, O=Example', 'absent'))]).setup(di);

        expect(await count()).toEqual(0);
    });

    describe('with a declaration that can not be applied as a whole', () => {
        type Declaration = [trustAnchor: string, value: string, type?: 'absent'];

        let realmName: string;
        let certificate: string;

        beforeEach(async () => {
            realmName = `conflict-${randomUUID().slice(0, 8)}`;
            certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');
        });

        function boot(trustAnchors: Record<string, 'absent' | 'createOnly'>, clients: Record<string, Declaration[]>) {
            const relations: RealmProvisioningRelations = {
                trustAnchors: Object.entries(trustAnchors).map(([name, type]) => ({
                    strategy: { type },
                    attributes: { name, ...(type === 'absent' ? {} : { certificate }) },
                })),
                clients: Object.entries(clients).map(([name, declarations]) => ({
                    strategy: { type: 'merge' },
                    attributes: { name },
                    relations: {
                        certificateIdentities: declarations.map(([trustAnchor, value, type]) => ({
                            strategy: { type: type ?? 'createOnly' },
                            attributes: {
                                trustAnchor,
                                type: 'subject',
                                value,
                            },
                        })),
                    },
                })),
            };

            return new ProvisionerModule([
                { load: async () => ({ realms: [{ attributes: { name: realmName }, relations }] }) },
            ]).setup(di);
        }

        async function read() {
            const { id: realmId } = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
            const anchors = await dataSource.getRepository(TrustAnchorEntity).findBy({ realmId });
            const identities = await dataSource.getRepository(ClientCertificateIdentityEntity).find({
                where: { realmId },
                relations: { client: true, trustAnchor: true },
            });

            return {
                anchors: anchors.map((row) => row.name).sort(),
                ids: identities.map((row) => row.id).sort(),
                identities: identities.map((row) => `${row.client.name} ${row.trustAnchor.name} ${row.value}`).sort(),
            };
        }

        it('should keep the identity two other clients are to take over', async () => {
            const anchors = { 'partner-ca': 'createOnly' } as const;

            await boot(anchors, { first: [['partner-ca', 'CN=etl']] });

            const before = await read();

            for (let i = 0; i < 2; i++) {
                await expect(boot(anchors, {
                    first: [['partner-ca', 'CN=etl', 'absent']],
                    second: [['partner-ca', 'CN=etl']],
                    third: [['partner-ca', 'CN=etl']],
                })).rejects.toThrow(new RegExp(`'CN=etl'.*'partner-ca'.*'third'.*'${realmName}'.*'second'`));
                expect(await read()).toEqual(before);
            }

            await boot(anchors, {
                first: [['partner-ca', 'CN=etl', 'absent']],
                second: [['partner-ca', 'CN=etl']],
                third: [['partner-ca', 'CN=other']],
            });
            expect((await read()).identities).toEqual(['second partner-ca CN=etl', 'third partner-ca CN=other']);
        });

        it('should judge two values that differ in letter case as the database does', async () => {
            const anchors = { 'partner-ca': 'createOnly' } as const;

            await boot(anchors, { first: [['partner-ca', 'CN=ETL']] });

            const before = await read();
            const change = () => boot(anchors, {
                first: [['partner-ca', 'CN=ETL', 'absent']],
                second: [['partner-ca', 'CN=etl']],
                third: [['partner-ca', 'CN=ETL']],
            });

            if (dataSource.options.type === 'mysql') {
                await expect(change()).rejects.toThrow(/'CN=ETL'.*'third'.*'CN=etl'.*'second'/);
                expect(await read()).toEqual(before);
            } else {
                await change();
                expect((await read()).identities).toEqual(['second partner-ca CN=etl', 'third partner-ca CN=ETL']);
            }
        });

        it('should keep every identity when an anchor declared absent stays in use', async () => {
            await boot({ 'old-ca': 'createOnly' }, { first: [['old-ca', 'CN=etl'], ['old-ca', 'CN=backup']] });

            const before = await read();
            const anchors = { 'old-ca': 'absent', 'new-ca': 'createOnly' } as const;

            for (let i = 0; i < 2; i++) {
                await expect(boot(anchors, { first: [['old-ca', 'CN=etl', 'absent'], ['new-ca', 'CN=etl']] }))
                    .rejects.toThrow(/'old-ca'.*in use \(1 reference\)/);

                // what the file adds is kept, as in every failed start
                expect(await read()).toMatchObject({
                    anchors: ['new-ca', 'old-ca'],
                    ids: expect.arrayContaining(before.ids),
                    identities: ['first new-ca CN=etl', 'first old-ca CN=backup', 'first old-ca CN=etl'],
                });
            }

            await boot(anchors, {
                first: [
                    ['old-ca', 'CN=etl', 'absent'],
                    ['old-ca', 'CN=backup', 'absent'],
                    ['new-ca', 'CN=etl'],
                ],
            });
            expect(await read()).toMatchObject({ anchors: ['new-ca'], identities: ['first new-ca CN=etl'] });
        });

        it('should count an identity that waits for a removal as a use of its anchor', async () => {
            await boot({ 'old-ca': 'createOnly' }, { first: [['old-ca', 'CN=etl']] });

            const before = await read();

            await expect(boot({ 'old-ca': 'absent' }, {
                first: [['old-ca', 'CN=etl', 'absent']],
                second: [['old-ca', 'CN=etl']],
            })).rejects.toThrow(/'old-ca'.*in use \(1 reference\)/);
            expect(await read()).toEqual(before);
        });
    });

    describe('with the URI of a client that can not be applied', () => {
        const uri = buildClientCertificateURI(randomUUID());

        const build = (
            realm: string,
            client: string,
            value: string,
            strategy?: ClientProvisioningEntity['strategy'],
            identityStrategy?: ClientCertificateIdentityProvisioningEntity['strategy'],
        ): RealmProvisioningEntity => ({
            attributes: { name: realm },
            relations: {
                clients: [{
                    ...(strategy ? { strategy } : {}),
                    attributes: { name: client },
                    relations: {
                        certificateIdentities: [{
                            ...(identityStrategy ? { strategy: identityStrategy } : {}),
                            attributes: {
                                trustAnchor: 'partner-ca',
                                type: 'uri',
                                value,
                            },
                        }],
                    },
                }],
            },
        });

        const provision = (...realms: RealmProvisioningEntity[]) => new ProvisionerModule([
            { load: async () => ({ realms: structuredClone(realms) }) },
        ]).setup(di);

        let realmName: string;
        let clientName: string;

        beforeEach(() => {
            realmName = `pin-${randomUUID().slice(0, 8)}`;
            clientName = `etl-${randomUUID().slice(0, 8)}`;
        });

        async function expectNothingWritten() {
            expect(await dataSource.getRepository(RealmEntity).countBy({ name: realmName })).toEqual(0);
            expect(await dataSource.getRepository(ClientEntity).countBy({ name: clientName })).toEqual(0);
        }

        it.each([
            ['unset', undefined, uri],
            ['createOnly', { type: 'createOnly' }, uri],
            ['createOnly, in another spelling', { type: 'createOnly' }, uri.toUpperCase()],
        ] as [string, ClientProvisioningEntity['strategy'], string][])('should refuse it for a client whose strategy is %s', async (_label, strategy, value) => {
            for (let i = 0; i < 2; i++) {
                await expect(provision(build(realmName, clientName, value, strategy)))
                    .rejects.toThrow(new RegExp(`'partner-ca'.*'${value}'.*'${clientName}'.*'${realmName}'.*merge`));
            }

            await expectNothingWritten();
        });

        it('should refuse it in a wildcard entry whatever the strategy', async () => {
            for (const strategy of [undefined, { type: 'merge' }, { type: 'replace' }] as ClientProvisioningEntity['strategy'][]) {
                await expect(provision(
                    build('*', clientName, uri, strategy),
                    { attributes: { name: realmName } },
                )).rejects.toThrow(new RegExp(`'partner-ca'.*'${uri}'.*'${clientName}'.*wildcard.*merge`));
            }

            await expectNothingWritten();
        });

        it('should judge the strategy an explicit realm leaves the client with', async () => {
            const wildcard = build('*', clientName, 'spiffe://example.org/etl', { type: 'merge' });

            await expect(provision(wildcard, build(realmName, clientName, uri)))
                .rejects.toThrow(new RegExp(`'${uri}'.*'${realmName}'`));

            await expectNothingWritten();
        });

        it('should refuse it from a file', async () => {
            const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'authup-pin-'));

            try {
                await fs.writeFile(path.join(cwd, 'pin.json'), JSON.stringify({ realms: [build(realmName, clientName, uri)] }));

                await expect(new ProvisionerModule([new FileProvisioningSource({ cwd })]).setup(di)).rejects.toThrow(uri);
            } finally {
                await fs.rm(cwd, { recursive: true });
            }

            await expectNothingWritten();
        });

        it('should leave a removal alone', async () => {
            const merge = { type: 'merge' } as const;
            const certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');

            await provision({
                attributes: { name: realmName },
                relations: {
                    trustAnchors: [{ attributes: { name: 'partner-ca', certificate } }],
                    clients: [{ attributes: { name: clientName } }],
                },
            });

            const client = await dataSource.getRepository(ClientEntity).findOneByOrFail({ name: clientName });
            const count = () => dataSource.getRepository(ClientCertificateIdentityEntity).countBy({ clientId: client.id });
            const own = buildClientCertificateURI(client.id);

            await provision(build(realmName, clientName, own, merge));
            expect(await count()).toEqual(1);

            await provision(build(realmName, clientName, own, merge, { type: 'absent' }));
            expect(await count()).toEqual(0);
        });
    });

    it.each([
        ['subject', 'CN=ETL', 'CN=etl'],
        ['uri', 'spiffe://example.org/ETL', 'spiffe://example.org/etl'],
    ] as const)('should replace a %s by one that differs in letter case only', async (type, before, after) => {
        const realmName = `${type}-case-${randomUUID().slice(0, 8)}`;
        const certificate = await fs.readFile('test/data/certificates/certificate.pem', 'utf8');
        const boot = (...certificateIdentities: ClientCertificateIdentityProvisioningEntity[]) => new ProvisionerModule([{
            load: async () => ({
                realms: [{
                    attributes: { name: realmName },
                    relations: {
                        trustAnchors: [{ attributes: { name: 'partner-ca', certificate } }],
                        clients: [{
                            strategy: { type: 'merge' },
                            attributes: { name: 'etl-job' },
                            relations: { certificateIdentities },
                        }],
                    },
                }],
            }),
        }]).setup(di);

        await boot({
            attributes: {
                trustAnchor: 'partner-ca',
                type,
                value: before,
            },
        });
        await boot(
            {
                attributes: {
                    trustAnchor: 'partner-ca',
                    type,
                    value: after,
                },
            },
            {
                strategy: { type: 'absent' },
                attributes: {
                    trustAnchor: 'partner-ca',
                    type,
                    value: before,
                },
            },
        );

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });
        const identities = await dataSource.getRepository(ClientCertificateIdentityEntity).findBy({ realmId: realm.id });

        expect(identities.map((row) => row.value)).toEqual([after]);
    });

    // A client declared before the permissions, roles and clients it names
    // binds all of them on the first boot (#3854), and roles and clients bind
    // permissions and roles another client owns (#3869).
    // Provisioning once stored a client's own permissions and roles without
    // a realm; the next boot gives them the client's realm together with
    // every row that refers to them, so a realm-scoped read reaches those.
    it('should give a realm-less client-owned row and its references the client realm', async () => {
        const realm = await dataSource.getRepository(RealmEntity).save({ name: 'realm-repair' });
        const client = await dataSource.getRepository(ClientEntity).save({
            name: 'legacy-console',
            realmId: realm.id,
        });
        const permission = await dataSource.getRepository(PermissionEntity).save({
            name: 'legacy_read',
            clientId: client.id,
            realmId: null,
        });
        const role = await dataSource.getRepository(RoleEntity).save({
            name: 'legacy-admin',
            clientId: client.id,
            realmId: null,
        });
        const rolePermission = await dataSource.getRepository(RolePermissionEntity).save({
            roleId: role.id,
            roleRealmId: null,
            permissionId: permission.id,
            permissionRealmId: null,
        });
        const clientRole = await dataSource.getRepository(ClientRoleEntity).save({
            clientId: client.id,
            clientRealmId: realm.id,
            roleId: role.id,
            roleRealmId: null,
        });

        await new ProvisionerModule([
            new FileProvisioningSource({ cwd: 'test/data/sources-realm-repair' }),
        ]).setup(di);

        const permissions = await dataSource.getRepository(PermissionEntity).findBy({ clientId: client.id });
        const roles = await dataSource.getRepository(RoleEntity).findBy({ clientId: client.id });

        expect(permissions).toEqual([expect.objectContaining({ id: permission.id, realmId: realm.id })]);
        expect(roles).toEqual([expect.objectContaining({ id: role.id, realmId: realm.id })]);

        expect(await dataSource.getRepository(RolePermissionEntity).findOneByOrFail({ id: rolePermission.id }))
            .toMatchObject({ roleRealmId: realm.id, permissionRealmId: realm.id });
        expect(await dataSource.getRepository(ClientRoleEntity).findOneByOrFail({ id: clientRole.id }))
            .toMatchObject({ roleRealmId: realm.id });
    });

    it('should bind every relation of a realm on the first boot', async () => {
        await new ProvisionerModule([
            new FileProvisioningSource({ cwd: 'test/data/sources-client-owned' }),
        ]).setup(di);

        const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: 'client-owned' });
        const findClient = (name: string) => dataSource.getRepository(ClientEntity).findOneByOrFail({
            name,
            realmId: realm.id,
        });
        const writer = await findClient('content-writer');
        const blogConsole = await findClient('blog-console');

        const ownedPermissions = await dataSource.getRepository(PermissionEntity).findBy({ clientId: blogConsole.id });

        expect(ownedPermissions.map((row) => row.realmId)).toEqual([realm.id, realm.id]);

        const writerPermissions = await dataSource.getRepository(ClientPermissionEntity).find({
            where: { clientId: writer.id },
            relations: { permission: true },
        });

        expect(writerPermissions.map((row) => row.permission.name).sort())
            .toEqual(['perm_a', 'perm_b', 'post_create', 'post_read']);

        const writerRoles = await dataSource.getRepository(ClientRoleEntity).find({
            where: { clientId: writer.id },
            relations: { role: true },
        });

        expect(writerRoles.map((row) => row.role.name).sort()).toEqual(['blog-editor', 'ops']);

        const readRolePermissions = async (name: string) => {
            const role = await dataSource.getRepository(RoleEntity).findOneByOrFail({ name, realmId: realm.id });
            const rows = await dataSource.getRepository(RolePermissionEntity).find({
                where: { roleId: role.id },
                relations: { permission: true },
            });

            return rows.map((row) => row.permission.name).sort();
        };

        expect(await readRolePermissions('ops')).toEqual(['perm_a', 'post_read']);
        expect(await readRolePermissions('blog-admin')).toEqual(['post_create', 'post_read']);
        expect(await readRolePermissions('blog-editor')).toEqual(['post_create']);

        const user = await dataSource.getRepository(UserEntity).findOneByOrFail({ name: 'alice', realmId: realm.id });
        const userRoles = await dataSource.getRepository(UserRoleEntity).find({
            where: { userId: user.id },
            relations: { role: true },
        });

        expect(userRoles.map((row) => row.role.name).sort()).toEqual(['blog-admin', 'ops']);
    });

    it('should remove an absent client together with the definitions it owns', async () => {
        const realm = await dataSource.getRepository(RealmEntity).save({ name: 'absent-owned' });
        const client = await dataSource.getRepository(ClientEntity).save({
            name: 'doomed-console',
            realmId: realm.id,
        });
        const root = await policyRepositoryAdapter.save(policyRepositoryAdapter.create({
            name: 'doomed-gate',
            type: BuiltInPolicyType.COMPOSITE,
            realmId: realm.id,
            clientId: client.id,
            children: [
                policyRepositoryAdapter.create({
                    name: 'doomed-gate-child',
                    type: BuiltInPolicyType.IDENTITY,
                    realmId: realm.id,
                    clientId: client.id,
                    types: ['user'],
                } as Record<string, any>),
            ],
        } as Record<string, any>));
        const child = await policyRepositoryAdapter.findOneByName('doomed-gate-child', { realmKey: realm.id });

        await dataSource.getRepository(ClientEntity).update({ id: client.id }, { accessPolicyId: root.id });

        const permission = await dataSource.getRepository(PermissionEntity).save({
            name: 'doomed_read',
            realmId: realm.id,
            clientId: client.id,
        });
        const role = await dataSource.getRepository(RoleEntity).save({ name: 'doomed-reader', realmId: realm.id });
        const grant = await dataSource.getRepository(RolePermissionEntity).save({
            roleId: role.id,
            roleRealmId: realm.id,
            permissionId: permission.id,
            permissionRealmId: realm.id,
            policyId: root.id,
        });

        const foreignPolicy = await policyRepositoryAdapter.save(policyRepositoryAdapter.create({
            name: 'doomed-realm-gate',
            type: BuiltInPolicyType.IDENTITY,
            realmId: realm.id,
            types: ['user'],
        } as Record<string, any>));
        const foreignPermission = await dataSource.getRepository(PermissionEntity).save({
            name: 'doomed_realm_read',
            realmId: realm.id,
        });
        const foreignLink = await dataSource.getRepository(PermissionPolicyEntity).save({
            permissionId: foreignPermission.id,
            permissionRealmId: realm.id,
            policyId: foreignPolicy.id,
        });

        await new ProvisionerModule([{
            load: async () => ({
                realms: [{
                    attributes: { name: 'absent-owned' },
                    relations: {
                        clients: [{
                            attributes: { name: 'doomed-console' },
                            strategy: { type: ProvisioningEntityStrategyType.ABSENT },
                        }],
                    },
                }],
            }),
        }]).setup(di);

        expect(await dataSource.getRepository(ClientEntity).findOneBy({ id: client.id })).toBeNull();
        expect(await dataSource.getRepository(PermissionEntity).findOneBy({ id: permission.id })).toBeNull();
        expect(await dataSource.getRepository(RolePermissionEntity).findOneBy({ id: grant.id })).toBeNull();
        expect(await dataSource.getRepository(PolicyEntity).findBy({ id: In([root.id, child!.id]) })).toEqual([]);

        expect(await dataSource.getRepository(RoleEntity).findOneBy({ id: role.id })).not.toBeNull();
        expect(await dataSource.getRepository(PolicyEntity).findOneBy({ id: foreignPolicy.id })).not.toBeNull();
        expect(await dataSource.getRepository(PermissionEntity).findOneBy({ id: foreignPermission.id })).not.toBeNull();
        expect(await dataSource.getRepository(PermissionPolicyEntity).findOneBy({ id: foreignLink.id })).not.toBeNull();
    });

    // Every realm carries the console system clients whose provisioned
    // scopes must reach the junction (#3347). Their names are reserved, so
    // a non-built-in row predates the reservation and must not shadow the
    // realm's system client. A legacy `web` row (plan 082 removed the `web`
    // system client) is an ordinary client now and must survive a boot
    // untouched.
    it('should deactivate an existing admin user when the admin user is disabled', async () => {
        const source = new DefaultProvisioningSource();
        const [realm] = await source.buildRealms({ ...di.resolve(ConfigInjectionKey), userAdminEnabled: false });
        const [admin] = realm.relations!.users!;

        expect(admin.attributes.active).toEqual(false);
        expect(admin.strategy).toEqual({
            type: ProvisioningEntityStrategyType.MERGE,
            attributes: ['active'],
        });
    });

    it('should reassert the system client active flag in both directions', async () => {
        const source = new DefaultProvisioningSource();
        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const clientRepository = di.resolve<Repository<Client>>(ClientEntity);

        const provision = async (clientSystemEnabled: boolean) => {
            const realms = await source.buildRealms({
                ...di.resolve(ConfigInjectionKey),
                clientSystemEnabled,
            });
            const provisioning = new ProvisionerModule([{ load: async () => ({ realms }) }]);

            await provisioning.setup(di);

            const realm = await realmRepository.findOneByOrFail({ name: REALM_MASTER_NAME });
            const client = await clientRepository.findOneByOrFail({ name: 'system', realmId: realm.id });

            return client.active;
        };

        expect(await provision(false)).toEqual(false);
        expect(await provision(true)).toEqual(true);
        expect(await provision(false)).toEqual(false);
    });

    it('should leave an existing admin user alone while it stays enabled', async () => {
        const source = new DefaultProvisioningSource();
        const [realm] = await source.buildRealms({
            ...di.resolve(ConfigInjectionKey),
            userAdminEnabled: true,
            userAdminPasswordReset: false,
        });
        const [admin] = realm.relations!.users!;

        expect(admin.strategy).toBeUndefined();
    });

    it('should provision the system clients of every realm and leave legacy web rows untouched', async () => {
        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const clientRepository = di.resolve<Repository<Client>>(ClientEntity);
        const clientScopeRepository = di.resolve<Repository<ClientScope>>(ClientScopeEntity);

        // A legacy realm holding a confidential client on a reserved name,
        // plus a pre-plan-082 `web` row the provisioner used to own.
        const legacyRealmName = `takeover-${randomUUID().slice(0, 8)}`;
        const legacyRealm = await realmRepository.save(realmRepository.create({ name: legacyRealmName }));
        // a realm with nothing seeded: pins that provisioning creates no
        // `web` row anymore
        const freshRealm = await realmRepository.save(
            realmRepository.create({ name: `fresh-${randomUUID().slice(0, 8)}` }),
        );

        await clientRepository.save(clientRepository.create({
            name: CLIENT_ADMIN_CONSOLE_NAME,
            realmId: legacyRealm.id,
            builtIn: false,
            authMethod: ClientAuthMethod.SECRET,
            tokenBindingMethod: ClientTokenBindingMethod.NONE,
            secret: 'legacy-secret',
            secretHashed: false,
            redirectUri: 'http://user-owned.example.com/**',
        }));
        await clientRepository.save(clientRepository.create({
            name: 'web',
            realmId: legacyRealm.id,
            builtIn: true,
            authMethod: ClientAuthMethod.NONE,
            tokenBindingMethod: ClientTokenBindingMethod.NONE,
            redirectUri: 'http://legacy-web.example.com/**',
        }));

        const provisioning = new ProvisionerModule([
            new DefaultProvisioningSource(),
        ]);

        await provisioning.setup(di);

        const readScopeNames = async (clientId: string) => {
            const rows = await clientScopeRepository.find({
                where: { clientId },
                relations: { scope: true },
            });

            return rows.map((row) => row.scope.name).sort();
        };

        const masterRealm = await realmRepository.findOneBy({ name: REALM_MASTER_NAME });

        // No realm gets a `web` system client anymore. Asserted on realms
        // THIS run created: a reused local mysql/postgres database may
        // legitimately hold a legacy master `web` row from a pre-plan-082
        // run (the documented survive-untouched posture).
        expect(await clientRepository.findBy({ name: 'web', realmId: freshRealm.id }))
            .toHaveLength(0);

        // ... and a pre-existing `web` row is not modified by boot.
        const legacyWebClient = await clientRepository.findOneBy({
            name: 'web',
            realmId: legacyRealm.id,
        });

        expect(legacyWebClient!.builtIn).toBe(true);
        expect(legacyWebClient!.redirectUri).toBe('http://legacy-web.example.com/**');
        expect(await readScopeNames(legacyWebClient!.id)).toEqual([]);

        // `secret` is a select:false column, so read it back explicitly.
        const legacyClient = await clientRepository
            .createQueryBuilder('client')
            .addSelect('client.secret')
            .where('client.name = :name', { name: CLIENT_ADMIN_CONSOLE_NAME })
            .andWhere('client.realmId = :realmId', { realmId: legacyRealm.id })
            .getOne();

        expect(legacyClient!.builtIn).toBe(true);
        expect(legacyClient!.authMethod).toBe(ClientAuthMethod.NONE);
        expect(legacyClient!.redirectUri).not.toBe('http://user-owned.example.com/**');

        // The client is public now, so the secret can never authenticate it
        // again and must not stay at rest.
        expect(legacyClient!.secret).toBeNull();

        expect(await readScopeNames(legacyClient!.id)).toEqual(
            [...SYSTEM_CLIENT_SCOPE_NAMES].sort(),
        );

        // Plan 079: every realm additionally carries the admin-console and
        // account-console system clients, scopes bound and displayName
        // seeded at create.
        for (const name of [CLIENT_ADMIN_CONSOLE_NAME, CLIENT_ACCOUNT_CONSOLE_NAME]) {
            for (const realm of [masterRealm!, legacyRealm, freshRealm]) {
                const client = await clientRepository.findOneBy({
                    name,
                    realmId: realm.id,
                });

                expect(client, `${name} in ${realm.name}`).not.toBeNull();
                expect(client!.builtIn).toBe(true);
                expect(client!.authMethod).toBe(ClientAuthMethod.NONE);
                expect(client!.displayName).not.toBeNull();
                expect(await readScopeNames(client!.id)).toEqual(
                    [...SYSTEM_CLIENT_SCOPE_NAMES].sort(),
                );
            }
        }
    });

    // ---------------------------------------------------------------
    // Wildcard realm entry (plan 082)
    // ---------------------------------------------------------------

    it('should load a wildcard realm entry from a provisioning file', async () => {
        const source = new FileProvisioningSource({ cwd: 'test/data/sources-wildcard' });
        const output = await source.load();

        expect(output.realms).toHaveLength(1);
        expect(output.realms![0].attributes).toEqual({ name: '*' });
        expect(output.realms![0].relations?.clients).toHaveLength(1);
        expect(output.realms![0].relations?.roles).toHaveLength(1);
    });

    it('should reject a reserved client name in a wildcard realm entry naming the file', async () => {
        const source = new FileProvisioningSource({ cwd: 'test/data/sources-wildcard-invalid' });

        await expect(source.load()).rejects.toThrow(/reserved-client\.yaml/);
        await expect(source.load()).rejects.toThrow(/reserved/);
    });

    it('should bind the default policy to a wildcard permission of a realm created at runtime', async () => {
        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const permissionRepository = dataSource.getRepository(PermissionEntity);
        const source = {
            async load() {
                return {
                    realms: [{
                        attributes: { name: '*' },
                        relations: { permissions: [{ attributes: { name: 'wildcard_runtime' } }] },
                    }],
                };
            },
        };

        await new ProvisionerModule([new DefaultProvisioningSource(), source]).setup(di);

        const realm = await realmRepository.save(
            realmRepository.create({ name: `wc-policy-${randomUUID().slice(0, 8)}` }),
        );

        try {
            await di.resolve(ProvisioningInjectionKey.WildcardRealmProvisioner).ensureForRealm(realm);

            const permission = await permissionRepository.findOneByOrFail({ name: 'wildcard_runtime', realmId: realm.id });
            const bound = await dataSource.getRepository(PermissionPolicyEntity).find({
                where: { permissionId: permission.id },
                relations: { policy: true },
            });

            expect(bound.map((row) => row.policy.name)).toEqual([SystemPolicyName.DEFAULT]);
        } finally {
            await permissionRepository.delete({ name: 'wildcard_runtime' });
            await realmRepository.delete({ id: realm.id });
        }
    });

    it('should bind the default policy although a later wildcard entry fails, and on a retry', async () => {
        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const permissionRepository = dataSource.getRepository(PermissionEntity);
        const junctionRepository = dataSource.getRepository(PermissionPolicyEntity);
        const source = {
            async load() {
                return {
                    realms: [{
                        attributes: { name: '*' },
                        relations: { permissions: [{ attributes: { name: 'wildcard_partial' } }] },
                    }],
                };
            },
        };

        await new ProvisionerModule([new DefaultProvisioningSource(), source]).setup(di);

        const provisioner = di.resolve(ProvisioningInjectionKey.WildcardRealmProvisioner);
        const realm = await realmRepository.save(
            realmRepository.create({ name: `wc-partial-${randomUUID().slice(0, 8)}` }),
        );
        const synchronizeMany = vi.spyOn(PermissionProvisioningSynchronizer.prototype, 'synchronizeMany');

        try {
            synchronizeMany.mockImplementationOnce(async function failAfter(this: PermissionProvisioningSynchronizer, ...args) {
                synchronizeMany.mockRestore();
                await this.synchronizeMany(...args);

                throw new Error('a later entry failed');
            });

            await expect(provisioner.ensureForRealm(realm)).rejects.toThrow('a later entry failed');

            const permission = await permissionRepository.findOneByOrFail({ name: 'wildcard_partial', realmId: realm.id });

            expect(await junctionRepository.countBy({ permissionId: permission.id })).toBe(1);

            await junctionRepository.delete({ permissionId: permission.id });
            await provisioner.ensureForRealm(realm);

            expect(await junctionRepository.countBy({ permissionId: permission.id })).toBe(1);
        } finally {
            synchronizeMany.mockRestore();
            await permissionRepository.delete({ name: 'wildcard_partial' });
            await realmRepository.delete({ id: realm.id });
        }
    });

    it('should not bind the default policy next to one a later declaration names', async () => {
        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const permissionRepository = dataSource.getRepository(PermissionEntity);
        const realm = await realmRepository.save(
            realmRepository.create({ name: `twice-${randomUUID().slice(0, 8)}` }),
        );
        const source = {
            async load() {
                return {
                    permissions: [{ attributes: { name: 'declared_twice', realmId: realm.id } }],
                    realms: [{
                        attributes: { name: realm.name },
                        relations: {
                            permissions: [{
                                attributes: { name: 'declared_twice' },
                                relations: { policies: [SystemPolicyName.CLIENT_OWNED] },
                            }],
                        },
                    }],
                };
            },
        };

        try {
            await new ProvisionerModule([new DefaultProvisioningSource(), source]).setup(di);

            const permission = await permissionRepository.findOneByOrFail({ name: 'declared_twice', realmId: realm.id });
            const bound = await dataSource.getRepository(PermissionPolicyEntity).find({
                where: { permissionId: permission.id },
                relations: { policy: true },
            });

            expect(bound.map((row) => row.policy.name)).toEqual([SystemPolicyName.CLIENT_OWNED]);
        } finally {
            await permissionRepository.delete({ name: 'declared_twice' });
            await realmRepository.delete({ id: realm.id });
        }
    });

    it('should apply a wildcard realm entry to every realm', async () => {
        const realmRepository = di.resolve<Repository<Realm>>(RealmEntity);
        const clientRepository = di.resolve<Repository<Client>>(ClientEntity);
        const roleRepository = di.resolve<Repository<Role>>(RoleEntity);

        // exists before boot, not declared anywhere in config (random
        // names: local mysql/postgres runs reuse the database)
        const preExistingName = `wc-pre-${randomUUID().slice(0, 8)}`;
        const declaredName = `wc-declared-${randomUUID().slice(0, 8)}`;
        const runtimeName = `wc-runtime-${randomUUID().slice(0, 8)}`;
        const preExisting = await realmRepository.save(
            realmRepository.create({ name: preExistingName }),
        );

        const wildcardSource = {
            async load() {
                return {
                    realms: [
                        {
                            attributes: { name: '*' },
                            relations: {
                                clients: [{ attributes: { name: 'portal', displayName: 'Portal' } }],
                                roles: [{ attributes: { name: 'template-role' } }],
                            },
                        },
                        {
                            attributes: { name: declaredName },
                            relations: { clients: [{ attributes: { name: 'portal', displayName: 'Explicit Portal' } }] },
                        },
                    ],
                };
            },
        };

        const provisioning = new ProvisionerModule([
            new DefaultProvisioningSource(),
            wildcardSource,
        ]);

        await provisioning.setup(di);

        const masterRealm = await realmRepository.findOneBy({ name: REALM_MASTER_NAME });
        const declaredRealm = await realmRepository.findOneBy({ name: declaredName });

        // fan-out: master rides the expansion into its explicit (default
        // source) block, the pre-existing realm rides the backfill loop
        for (const realm of [masterRealm!, preExisting]) {
            const portal = await clientRepository.findOneBy({ name: 'portal', realmId: realm.id });

            expect(portal, `portal in ${realm.name}`).not.toBeNull();
            expect(portal!.displayName).toBe('Portal');

            const role = await roleRepository.findOneBy({ name: 'template-role', realmId: realm.id });

            expect(role, `template-role in ${realm.name}`).not.toBeNull();
        }

        // explicit block wins per attribute; wildcard-only relations union in
        const declaredPortal = await clientRepository.findOneBy({
            name: 'portal',
            realmId: declaredRealm!.id,
        });

        expect(declaredPortal!.displayName).toBe('Explicit Portal');
        expect(await roleRepository.findOneBy({
            name: 'template-role',
            realmId: declaredRealm!.id,
        })).not.toBeNull();

        // runtime hook: the DI-registered provisioner covers realms created
        // after boot (RealmService invokes it on create)
        const runtimeRealm = await realmRepository.save(
            realmRepository.create({ name: runtimeName }),
        );
        const wildcardProvisioner = di.resolve(ProvisioningInjectionKey.WildcardRealmProvisioner);

        await wildcardProvisioner.ensureForRealm(runtimeRealm);

        expect(await clientRepository.findOneBy({
            name: 'portal',
            realmId: runtimeRealm.id,
        })).not.toBeNull();

        // createOnly (the default): a per-realm admin edit survives a boot
        await clientRepository.update({ id: declaredPortal!.id }, { displayName: 'Admin Edited' });
        await new ProvisionerModule([
            new DefaultProvisioningSource(),
            wildcardSource,
        ]).setup(di);
        expect((await clientRepository.findOneBy({ id: declaredPortal!.id }))!.displayName)
            .toBe('Admin Edited');

        // a merge child reasserts on every realm each boot
        await new ProvisionerModule([
            new DefaultProvisioningSource(),
            {
                async load() {
                    return {
                        realms: [{
                            attributes: { name: '*' },
                            relations: {
                                clients: [{
                                    attributes: { name: 'portal', displayName: 'Reasserted' },
                                    strategy: { type: 'merge' },
                                }],
                            },
                        }],
                    };
                },
            },
        ]).setup(di);

        for (const realm of [masterRealm!, preExisting, runtimeRealm]) {
            const portal = await clientRepository.findOneBy({ name: 'portal', realmId: realm.id });

            expect(portal!.displayName, `portal in ${realm.name}`).toBe('Reasserted');
        }

        // an absent child sweeps the entity out of every realm
        await new ProvisionerModule([
            new DefaultProvisioningSource(),
            {
                async load() {
                    return {
                        realms: [{
                            attributes: { name: '*' },
                            relations: {
                                clients: [{
                                    attributes: { name: 'portal' },
                                    strategy: { type: 'absent' },
                                }],
                            },
                        }],
                    };
                },
            },
        ]).setup(di);

        for (const realm of [masterRealm!, preExisting, declaredRealm!, runtimeRealm]) {
            expect(
                await clientRepository.findOneBy({ name: 'portal', realmId: realm.id }),
                `portal in ${realm.name}`,
            ).toBeNull();
        }
    });

    // ---------------------------------------------------------------
    // User passwords
    // ---------------------------------------------------------------

    describe('user passwords', () => {
        const credentialsService = new UserCredentialsService();

        let authenticator: UserAuthenticator;

        beforeAll(async () => {
            await new IdentityModule().setup(di);

            authenticator = new UserAuthenticator(di.resolve(IdentityInjectionKey.Resolver));
        });

        const boot = (
            realmName: string,
            password: string,
            strategy?: UserProvisioningEntity['strategy'],
        ) => new ProvisionerModule([{
            load: async () => ({
                realms: [{
                    attributes: { name: realmName },
                    relations: { users: [{ strategy, attributes: { name: 'alice', password } }] },
                }],
            }),
        }]).setup(di);

        const buildRealmName = () => `passwords-${randomUUID().slice(0, 8)}`;

        const readUser = async (realmName: string) => {
            const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: realmName });

            return dataSource.getRepository(UserEntity).createQueryBuilder('user')
                .addSelect('user.password')
                .where({ name: 'alice', realmId: realm.id })
                .getOneOrFail();
        };

        const insertUser = async (password: string | null) => {
            const realm = await dataSource.getRepository(RealmEntity).save({ name: buildRealmName() });

            await dataSource.getRepository(UserEntity).save({
                name: 'alice',
                email: 'alice@example.com',
                realmId: realm.id,
                password,
            });

            return realm.name;
        };

        it('should let a user of a realm entry and of the wildcard entry sign in', async () => {
            const realmName = buildRealmName();

            await boot(realmName, 'first-password');
            await expect(authenticator.authenticate('alice', 'first-password', realmName))
                .resolves.toMatchObject({ name: 'alice' });

            const other = await dataSource.getRepository(RealmEntity).save({ name: buildRealmName() });

            await boot('*', 'wildcard-password');
            await expect(authenticator.authenticate('alice', 'wildcard-password', other.name))
                .resolves.toMatchObject({ name: 'alice' });

            await dataSource.getRepository(UserEntity).delete({ name: 'alice' });
        });

        it.each([
            { type: ProvisioningEntityStrategyType.MERGE },
            { type: ProvisioningEntityStrategyType.MERGE, attributes: ['password' as const] },
            { type: ProvisioningEntityStrategyType.REPLACE },
        ])('should keep the hash under $type $attributes until the declared password changes', async (strategy) => {
            const realmName = buildRealmName();

            await boot(realmName, 'first-password', strategy);

            const first = await readUser(realmName);

            await boot(realmName, 'first-password', strategy);
            expect((await readUser(realmName)).password).toEqual(first.password);

            await boot(realmName, first.password!, strategy);
            expect((await readUser(realmName)).password).toEqual(first.password);

            await boot(realmName, 'second-password', strategy);
            await expect(authenticator.authenticate('alice', 'second-password', realmName))
                .resolves.toMatchObject({ id: first.id });
            await expect(authenticator.authenticate('alice', 'first-password', realmName)).rejects.toThrow();
        });

        it('should write no user under merge while the file is unchanged', async () => {
            const realmName = buildRealmName();

            await boot(realmName, 'first-password', { type: ProvisioningEntityStrategyType.MERGE });

            const { id } = await readUser(realmName);
            const updated = vi.fn();
            const subscriber = { listenTo: () => UserEntity, afterUpdate: updated };

            dataSource.subscribers.push(subscriber);

            try {
                await boot(realmName, 'first-password', { type: ProvisioningEntityStrategyType.MERGE });
                expect(updated).not.toHaveBeenCalled();

                await boot(realmName, 'second-password', { type: ProvisioningEntityStrategyType.MERGE });
                expect(updated).toHaveBeenCalledOnce();
                expect(updated.mock.calls[0]![0].entity.id).toEqual(id);
            } finally {
                dataSource.subscribers.splice(dataSource.subscribers.indexOf(subscriber), 1);
            }
        });

        it('should hash a plaintext password no file declares at boot and log neither name nor value', async () => {
            const info = vi.spyOn(di.resolve(LoggerInjectionKey), 'info');
            const realmName = await insertUser('legacy-password');

            await new ProvisionerModule().setup(di);

            const lines = info.mock.calls.map(([message]) => String(message));

            info.mockRestore();

            expect(isBCryptHash((await readUser(realmName)).password!)).toBe(true);
            await expect(authenticator.authenticate('alice', 'legacy-password', realmName))
                .resolves.toMatchObject({ name: 'alice' });

            expect(lines.filter((line) => line.startsWith('Hashed '))).toEqual([
                'Hashed 1 user password an older release stored in plaintext.',
            ]);
            expect(lines.join('\n')).not.toMatch(/alice|legacy-password/);
        });

        it('should hash only plaintext passwords and change nothing on a second pass', async () => {
            const hash = await credentialsService.protect('hashed-password');
            const plain = await insertUser('legacy-password');
            const hashed = await insertUser(hash);
            const empty = await insertUser('');
            const none = await insertUser(null);

            expect(await hashPlaintextUserPasswords(dataSource)).toEqual(1);

            const converted = (await readUser(plain)).password;

            expect(await hashPlaintextUserPasswords(dataSource)).toEqual(0);

            expect((await readUser(plain)).password).toEqual(converted);
            expect((await readUser(hashed)).password).toEqual(hash);
            expect((await readUser(empty)).password).toEqual('');
            expect((await readUser(none)).password).toBeNull();
        });

        it('should leave a password alone that changed after it was read', async () => {
            const realmName = await insertUser('legacy-password');
            const { id } = await readUser(realmName);
            const changed = await credentialsService.protect('changed-password');
            const protect = vi.spyOn(UserCredentialsService.prototype, 'protect')
                .mockImplementationOnce(async () => {
                    await dataSource.getRepository(UserEntity).update({ id }, { password: changed });

                    return 'never-stored';
                });

            try {
                expect(await hashPlaintextUserPasswords(dataSource)).toEqual(0);
            } finally {
                protect.mockRestore();
            }

            expect((await readUser(realmName)).password).toEqual(changed);
        });

        it('should not expose the password when the update fails', async () => {
            const realmName = await insertUser('legacy-password');
            const execute = vi.spyOn(UpdateQueryBuilder.prototype, 'execute')
                .mockRejectedValueOnce(new QueryFailedError('UPDATE', ['legacy-password'], new Error('lock timeout')));

            try {
                const error = await hashPlaintextUserPasswords(dataSource).then(() => undefined, (e: Error) => e);

                expect(error).toBeInstanceOf(Error);
                expect(inspect(error, { depth: null })).not.toContain('legacy-password');
            } finally {
                execute.mockRestore();
                await dataSource.getRepository(UserEntity).delete({ id: (await readUser(realmName)).id });
            }
        });
    });

    // ---------------------------------------------------------------
    // Policy provisioning
    // ---------------------------------------------------------------

    describe('policy provisioning', () => {
        // ---------------------------------------------------------------
        // Backfill — must run before any policy sync so the permission
        // has createdAt < default policy createdAt
        // ---------------------------------------------------------------

        it('should assign default policy to permissions without it via junction table', async () => {
            const defaultPolicy = await policyRepositoryAdapter.findOneByName(SystemPolicyName.DEFAULT);

            expect(defaultPolicy).toBeDefined();

            const permissionRepo = dataSource.getRepository(PermissionEntity);
            const junctionRepo = dataSource.getRepository(PermissionPolicyEntity);
            const realm = await dataSource.getRepository(RealmEntity).findOneByOrFail({ name: REALM_MASTER_NAME });

            const unbound = await permissionRepo.save(permissionRepo.create({
                name: 'old_permission_backfill',
                builtIn: false,
                realmId: realm.id,
            }));

            expect(await junctionRepo.countBy({ permissionId: unbound.id })).toBe(0);

            await assignDefaultPolicy();

            const junctions = await junctionRepo.findBy({ permissionId: unbound.id });

            expect(junctions).toHaveLength(1);
            expect(junctions[0].policyId).toBe(defaultPolicy!.id);
            expect(junctions[0].permissionRealmId).toBe(realm.id);
            expect(junctions[0].policyRealmId).toBe(defaultPolicy!.realmId);
        });

        it('should not duplicate junction when permission already has default policy', async () => {
            const junctionRepo = dataSource.getRepository(PermissionPolicyEntity);
            const permission = await dataSource.getRepository(PermissionEntity).findOneByOrFail({ name: 'user_create' });

            const existing = await junctionRepo.findBy({ permissionId: permission.id });

            expect(existing.length).toBeGreaterThan(0);

            const countBefore = await junctionRepo.count();

            await assignDefaultPolicy();
            await assignDefaultPolicy();

            expect(await junctionRepo.count()).toBe(countBefore);
            expect(await junctionRepo.findBy({ permissionId: permission.id })).toEqual(existing);
        });

        // ---------------------------------------------------------------
        // Policy sync tests — policies already exist from backfill test
        // ---------------------------------------------------------------

        it('should create all leaf policies with correct type and builtIn', async () => {
            const identity = await policyRepositoryAdapter.findOneByName(SystemPolicyName.IDENTITY);

            expect(identity).toBeDefined();
            expect(identity!.type).toBe(BuiltInPolicyType.IDENTITY);
            expect(identity!.builtIn).toBe(true);
            expect(identity!.realmId).toBeNull();

            const permBinding = await policyRepositoryAdapter.findOneByName(SystemPolicyName.PERMISSION_BINDING);

            expect(permBinding).toBeDefined();
            expect(permBinding!.type).toBe(BuiltInPolicyType.PERMISSION_BINDING);
            expect(permBinding!.builtIn).toBe(true);

            // The realm-match baseline child + the standalone realm policies were removed
            // in favour of the realmScope enum on junctions.
            expect(await policyRepositoryAdapter.findOneByName(SystemPolicyName.REALM_MATCH)).toBeNull();
            expect(await policyRepositoryAdapter.findOneByName('system.realm-bound')).toBeNull();
            expect(await policyRepositoryAdapter.findOneByName('system.realm-or-global')).toBeNull();
        });

        it('should create system.default composite with correct children and decisionStrategy', async () => {
            const defaultPolicy = await policyRepositoryAdapter.findOneByName(SystemPolicyName.DEFAULT);

            expect(defaultPolicy).toBeDefined();
            expect(defaultPolicy!.type).toBe(BuiltInPolicyType.COMPOSITE);
            expect(defaultPolicy!.builtIn).toBe(true);
            expect(defaultPolicy!.realmId).toBeNull();

            const defaultPolicyEA: Partial<CompositePolicy> = defaultPolicy!;

            expect(defaultPolicyEA.decisionStrategy).toBe(DecisionStrategy.UNANIMOUS);

            const children = await policyRepositoryAdapter.findManyBy({ parentId: defaultPolicy!.id });

            expect(children).toHaveLength(2);

            const childNames = children.map((c) => c.name).sort();

            expect(childNames).toEqual([
                SystemPolicyName.IDENTITY,
                SystemPolicyName.PERMISSION_BINDING,
            ].sort());
        });

        it('should be idempotent — running twice produces same result', async () => {
            const permissionPolicyRepositoryAdapter = new PermissionPolicyRepositoryAdapter(
                di.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity),
            );
            const synchronizer = new PolicyProvisioningSynchronizer({
                repository: policyRepositoryAdapter,
                permissionPolicyRepository: permissionPolicyRepositoryAdapter,
            });

            await synchronizer.synchronize(new DefaultProvisioningSource().buildPolicies()[0]);

            const countBefore = (await policyRepositoryAdapter.findManyBy({})).length;

            await synchronizer.synchronize(new DefaultProvisioningSource().buildPolicies()[0]);

            const countAfter = (await policyRepositoryAdapter.findManyBy({})).length;

            expect(countAfter).toBe(countBefore);

            const allPolicies = await policyRepositoryAdapter.findManyBy({ realmId: null, clientId: null });
            const systemNames = [
                SystemPolicyName.DEFAULT,
                SystemPolicyName.IDENTITY,
                SystemPolicyName.PERMISSION_BINDING,
            ];

            systemNames.forEach((name) => {
                const matches = allPolicies.filter((p) => p.name === name);

                expect(matches).toHaveLength(1);
            });
        });

        it('should delete stale child without permission references', async () => {
            const permissionPolicyRepositoryAdapter = new PermissionPolicyRepositoryAdapter(
                di.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity),
            );
            const synchronizer = new PolicyProvisioningSynchronizer({
                repository: policyRepositoryAdapter,
                permissionPolicyRepository: permissionPolicyRepositoryAdapter,
            });

            const base = new DefaultProvisioningSource().buildPolicies()[0];
            const inputWithExtra: PolicyProvisioningEntity = {
                ...base,
                children: [
                    ...base.children!,
                    {
                        attributes: {
                            name: 'system.stale-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                    },
                ],
            };

            await synchronizer.synchronize(inputWithExtra);

            let staleChild = await policyRepositoryAdapter.findOneByName('system.stale-child');

            expect(staleChild).toBeDefined();

            await synchronizer.synchronize(new DefaultProvisioningSource().buildPolicies()[0]);

            staleChild = await policyRepositoryAdapter.findOneByName('system.stale-child');
            expect(staleChild).toBeNull();
        });

        it('should detach stale child with permission references', async () => {
            const permissionPolicyRepositoryAdapter = new PermissionPolicyRepositoryAdapter(
                di.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity),
            );
            const synchronizer = new PolicyProvisioningSynchronizer({
                repository: policyRepositoryAdapter,
                permissionPolicyRepository: permissionPolicyRepositoryAdapter,
            });

            const base = new DefaultProvisioningSource().buildPolicies()[0];
            const inputWithExtra: PolicyProvisioningEntity = {
                ...base,
                children: [
                    ...base.children!,
                    {
                        attributes: {
                            name: 'system.referenced-child',
                            type: BuiltInPolicyType.IDENTITY,
                            builtIn: true,
                            realmId: null,
                        },
                        extraAttributes: { types: ['user'] },
                    },
                ],
            };

            await synchronizer.synchronize(inputWithExtra);

            const referencedChild = await policyRepositoryAdapter.findOneByName('system.referenced-child');

            expect(referencedChild).toBeDefined();

            const permissionRepo = di.resolve<Repository<Permission>>(PermissionEntity);
            const testPermission = await permissionRepo.save(
                permissionRepo.create({
                    name: 'test_permission_ref',
                    builtIn: false,
                }),
            );

            const junctionRepo = di.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity);

            await junctionRepo.save(
                junctionRepo.create({
                    permissionId: testPermission.id,
                    policyId: referencedChild!.id,
                }),
            );

            await synchronizer.synchronize(new DefaultProvisioningSource().buildPolicies()[0]);

            const detached = await policyRepositoryAdapter.findOneByName('system.referenced-child');

            expect(detached).toBeDefined();
            expect(detached!.parentId).toBeNull();
            expect(detached!.builtIn).toBe(false);
            expect((detached as Record<string, any>).types).toEqual(['user']);
        });

        it('should write no policy and record no policy event on a repeated boot', async () => {
            const events = dataSource.getRepository<Event>(EventEntity);
            const count = () => events.countBy({
                scope: EventScope.ENTITY,
                refType: In([EntityType.POLICY, EntityType.POLICY_ATTRIBUTE]),
            });
            const updatedAt = async () => (await dataSource.getRepository(PolicyEntity).find({ order: { id: 'ASC' } }))
                .map((policy) => `${policy.id}:${policy.updatedAt}`);

            await new ProvisionerModule([new DefaultProvisioningSource()]).setup(di);

            const before = await count();
            const stored = await updatedAt();

            await new ProvisionerModule([new DefaultProvisioningSource()]).setup(di);

            expect(await count()).toEqual(before);
            expect(await updatedAt()).toEqual(stored);
        });

        // ---------------------------------------------------------------
        // Config: default policy assignment (n:m junction)
        // ---------------------------------------------------------------

        it('should create permission-policy junction for system.default after provisioning', async () => {
            const defaultPolicy = await policyRepositoryAdapter.findOneByName(SystemPolicyName.DEFAULT);

            expect(defaultPolicy).toBeDefined();

            const permissionRepo = di.resolve<Repository<Permission>>(PermissionEntity);
            const junctionRepo = di.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity);

            const permission = await permissionRepo.findOneBy({ name: 'user_create' });

            expect(permission).toBeDefined();

            const junction = await junctionRepo.findOneBy({
                permissionId: permission!.id,
                policyId: defaultPolicy!.id,
            });

            expect(junction).toBeDefined();
        });

        it('should not duplicate junction when default policy already assigned', async () => {
            const defaultPolicy = await policyRepositoryAdapter.findOneByName(SystemPolicyName.DEFAULT);

            expect(defaultPolicy).toBeDefined();

            const junctionRepo = dataSource.getRepository(PermissionPolicyEntity);
            const permission = await dataSource.getRepository(PermissionEntity).findOneByOrFail({ name: 'user_create' });
            const where = { permissionId: permission.id, policyId: defaultPolicy!.id };

            expect(await junctionRepo.countBy(where)).toBe(1);

            await assignDefaultPolicy();

            expect(await junctionRepo.countBy(where)).toBe(1);
        });

        it('should bind unbound permissions to the global system.default only', async () => {
            const realm = await dataSource.getRepository(RealmEntity).save({ name: 'default-policy-owners' });
            const client = await dataSource.getRepository(ClientEntity).save({ name: 'default-policy-app', realmId: realm.id });
            const policyRepo = dataSource.getRepository(PolicyEntity);
            const junctionRepo = dataSource.getRepository(PermissionPolicyEntity);

            const global = await policyRepo.findOneByOrFail({
                name: SystemPolicyName.DEFAULT,
                realmId: IsNull(),
                clientId: IsNull(),
            });
            const owned = await policyRepo.save([
                {
                    id: '00000000-0000-7000-8000-000000000001',
                    name: SystemPolicyName.DEFAULT,
                    type: BuiltInPolicyType.IDENTITY,
                    realmId: realm.id,
                    clientId: null,
                },
                {
                    id: '00000000-0000-7000-8000-000000000002',
                    name: SystemPolicyName.DEFAULT,
                    type: BuiltInPolicyType.IDENTITY,
                    realmId: realm.id,
                    clientId: client.id,
                },
            ]);

            const permission = await dataSource.getRepository(PermissionEntity).save({ name: 'default_policy_unbound' });

            try {
                await assignDefaultPolicy();

                expect(await junctionRepo.findBy({ permissionId: permission.id }))
                    .toEqual([expect.objectContaining({ policyId: global.id })]);

                await policyRepo.update({ id: global.id }, { name: 'system.default-parked' });

                const next = await dataSource.getRepository(PermissionEntity).save({ name: 'default_policy_unbound_next' });

                await assignDefaultPolicy();

                expect(await junctionRepo.countBy({ permissionId: next.id })).toBe(0);
            } finally {
                await policyRepo.update({ id: global.id }, { name: SystemPolicyName.DEFAULT });
                await policyRepo.remove(owned);
                await dataSource.getRepository(PermissionEntity).delete({ name: In(['default_policy_unbound', 'default_policy_unbound_next']) });
                await dataSource.getRepository(ClientEntity).delete({ id: client.id });
                await dataSource.getRepository(RealmEntity).delete({ id: realm.id });
            }
        });
    });
});
