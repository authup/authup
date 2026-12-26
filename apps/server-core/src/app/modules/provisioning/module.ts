/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { SystemPolicyName } from '@authup/core-kit';
import type {
    Client,
    ClientCertificateIdentity,
    ClientPermission,
    ClientRole,
    ClientScope,
    ClientTokenExchangeCapability,
    Path,
    PermissionPolicy,
    Realm,
    Role,
    RolePermission,
    Scope,
    UserPermission,
    UserRole,
} from '@authup/core-kit';
import type { DataSource, Repository } from 'typeorm';
import { withDatabaseLock } from 'typeorm-extension';
import {
    ClientCertificateIdentityEntity,
    ClientEntity,
    ClientPermissionEntity,
    ClientRoleEntity,
    ClientScopeEntity,
    ClientTokenExchangeCapabilityEntity,
    PathEntity,
    PermissionEntity,
    RealmEntity,
    RoleEntity,
    RolePermissionEntity,
    ScopeEntity,
    UserPermissionEntity,
    UserRoleEntity,
} from '../../../adapters/database/index.ts';
import {
    PermissionPolicyEntity,
    UserEntity,
} from '../../../adapters/database/domains/index.ts';
import { PolicyRepository } from '../database/repositories/policy/index.ts';
import { convertLegacyAttributes } from '../database/repositories/attribute/index.ts';
import type { IContainer } from 'eldin';
import {
    ClientCertificateIdentityProvisioningSynchronizer,
    ClientProvisioningSynchronizer,
    ClientTokenExchangeCapabilityProvisioningSynchronizer,
    GraphProvisioningSynchronizer,
    PathProvisioningSynchronizer,
    PermissionProvisioningSynchronizer,
    PolicyProvisioningSynchronizer,
    RealmProvisioningSynchronizer,
    RoleProvisioningSynchronizer,
    ScopeProvisioningSynchronizer,
    TrustAnchorProvisioningSynchronizer,
    UserProvisioningSynchronizer,
} from '../../../core/provisioning/synchronizer/index.ts';
import { assertCertificateIdentitiesConsistent } from '../../../core/provisioning/entities/index.ts';
import type { RealmProvisioningRelations } from '../../../core/provisioning/entities/index.ts';
import {
    WildcardRealmProvisioner,
    expandWildcardRealmEntry,
    extractWildcardRealmEntry,
} from '../../../core/provisioning/wildcard/index.ts';
import type { IProvisioningSource } from '../../../core/provisioning/types.ts';
import { PROVISIONING_DATABASE_LOCK, ProvisioningInjectionKey } from './constants.ts';
import { ProvisioningRealmRepairer } from './realm-repairer.ts';
import {
    ClientCertificateIdentityRepositoryAdapter,
    ClientPermissionRepositoryAdapter,
    ClientRepositoryAdapter,
    ClientRoleRepositoryAdapter,
    ClientScopeRepositoryAdapter,
    ClientTokenExchangeCapabilityRepositoryAdapter,
    KeyRepositoryAdapter,
    PathRepositoryAdapter,
    PermissionPolicyRepositoryAdapter,
    PermissionRepositoryAdapter,
    PolicyRepositoryAdapter,
    RealmRepositoryAdapter,
    RolePermissionRepositoryAdapter,
    RoleRepositoryAdapter,
    ScopeRepositoryAdapter,
    TrustAnchorRepositoryAdapter,
    UserPermissionRepositoryAdapter,
    UserRepositoryAdapter,
    UserRoleRepositoryAdapter,
} from '../database/repositories/index.ts';
import { DATABASE_LOCK_OPTIONS, DatabaseInjectionKey } from '../database/index.ts';
import type { IModule, ModuleDependency } from 'orkos';
import { ModuleName } from '../constants.ts';
import fs from 'node:fs';
import { ConfigInjectionKey, getAppOrigins } from '../config/index.ts';
import { SymmetricCipher } from '@authup/server-kit';
import { LoggerInjectionKey } from '../logger/index.ts';
import { SystemClientProvisioner } from '../../../core/entities/client/index.ts';
import { KeyProvisioner } from '../../../core/key/index.ts';
import type { IKeyStore, IRealmCipher } from '../../../core/key/index.ts';
import { RealmCipher } from '../../../core/key/realm-cipher.ts';
import { AuthenticationInjectionKey } from '../authentication/constants.ts';
import { OAuth2InjectionToken } from '../oauth2/constants.ts';
import { CompositeProvisioningSource, FileProvisioningSource } from './sources/index.ts';

export class ProvisionerModule implements IModule {
    readonly name: string;

    readonly dependencies: (string | ModuleDependency)[];

    protected sources: IProvisioningSource[];

    constructor(sources: IProvisioningSource[] = []) {
        this.name = ModuleName.PROVISIONING;
        // AUTHENTICATION for the session manager a rewritten password ends
        // the user's sessions through. Optional: a graph without it still
        // provisions, and revokes nothing.
        this.dependencies = [
            ModuleName.CONFIG,
            ModuleName.DATABASE,
            { name: ModuleName.AUTHENTICATION, optional: true },
        ];
        this.sources = sources;
    }

    /**
     * Provisioning is a reconciliation pass of find-then-insert pairs with no
     * guard between the two statements, so two replicas booting against an
     * unprovisioned database interleave and either collide on a unique key or,
     * for the four entity types whose unique tuple contains a nullable column,
     * silently write duplicate rows. One mutex around the whole pass
     * closes both halves (issue #3356).
     */
    async setup(container: IContainer): Promise<void> {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);

        // Rows an older release wrote are found by a filter only once typed.
        // Outside the lock: every row update is guarded, so replicas may run
        // it side by side, and a long pass must not time out their lock wait.
        const converted = await convertLegacyAttributes(dataSource);

        if (converted > 0) {
            container.resolve(LoggerInjectionKey).info(`Typed ${converted} attribute row${converted === 1 ? '' : 's'} an older release wrote.`);
        }

        await withDatabaseLock(
            dataSource,
            PROVISIONING_DATABASE_LOCK,
            () => this.provision(container),
            DATABASE_LOCK_OPTIONS,
        );
    }

    protected async provision(container: IContainer): Promise<void> {
        const sources = [...this.sources];

        const config = container.resolve(ConfigInjectionKey);
        const logger = container.resolve(LoggerInjectionKey);
        const provisioningDir = config.provisioningDirectoryPath;

        if (fs.existsSync(provisioningDir)) {
            sources.push(new FileProvisioningSource({ cwd: provisioningDir, logger }));
        } else {
            logger.info(`Provisioning directory ${provisioningDir} does not exist; file-based provisioning is skipped.`);
        }

        const composite = new CompositeProvisioningSource(sources);
        const data = await composite.load(container);

        // ---------------------------------------------------------------
        // Wildcard realm entry (plan 082): split the `name: "*"` entry out
        // of `data.realms` and deep-merge it UNDER every explicit realm
        // entry (explicit wins per attribute, relation lists union) so the
        // graph sync below covers declared realms in one pass. Realms
        // without an explicit entry get the wildcard applied by the
        // backfill loop; runtime-created realms via the DI-registered
        // provisioner (RealmService hook).
        // ---------------------------------------------------------------
        const wildcardEntry = extractWildcardRealmEntry(data);
        let wildcardVariants : Map<string, RealmProvisioningRelations> | undefined;

        if (wildcardEntry) {
            wildcardVariants = expandWildcardRealmEntry(wildcardEntry, data);
        }

        assertCertificateIdentitiesConsistent([
            // first, since its clients are merged into every explicit entry
            ...(wildcardEntry ? [wildcardEntry] : []),
            ...(data.realms ?? []),
        ]);

        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);

        const permissionRepository = new PermissionRepositoryAdapter({
            repository: container.resolve<Repository<PermissionEntity>>(PermissionEntity),
            realmRepository,
        });

        const policyRepository = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(dataSource),
            realmRepository,
        });

        const pathRepository = new PathRepositoryAdapter({
            repository: container.resolve<Repository<Path>>(PathEntity),
            realmRepository,
        });

        // ---------------------------------------------------------------
        // Synchronize all entities (folders → policies → permissions → ...)
        // ---------------------------------------------------------------

        const permissionPolicyRepository = new PermissionPolicyRepositoryAdapter(
            container.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity),
        );

        const policySynchronizer = new PolicyProvisioningSynchronizer({
            repository: policyRepository,
            permissionPolicyRepository,
            pathRepository,
        });

        const queryCache = container.resolve(DatabaseInjectionKey.QueryCache);
        const roleRepository = new RoleRepositoryAdapter({
            repository: container.resolve<Repository<Role>>(RoleEntity),
            realmRepository,
        }, queryCache);
        const clientRepository = new ClientRepositoryAdapter({
            repository: container.resolve<Repository<Client>>(ClientEntity),
            realmRepository,
        }, queryCache);
        const scopeRepository = new ScopeRepositoryAdapter({
            repository: container.resolve<Repository<Scope>>(ScopeEntity),
            realmRepository,
        });
        const clientScopeRepository = new ClientScopeRepositoryAdapter(
            container.resolve<Repository<ClientScope>>(ClientScopeEntity),
        );

        // The oauth2 module's key store registration is PREFERRED but
        // optional, so provisioning stays runnable in minimal module graphs
        // (test setup, CLI) where oauth2 never registered one; the locally
        // constructed fallback handles the KEK identically. Sharing the
        // instance when it exists matters because mint de-duplication is per
        // adapter (see KeyRepositoryAdapter.mintExclusive): a second adapter
        // has its own in-flight map, so the boot backfill and a concurrent
        // realm-create request would each mint their own key. The same store
        // backs the realm cipher a file-provisioned encrypted client secret
        // is stored under.
        const keyStore = container.has(OAuth2InjectionToken.KeyStore) ?
            container.resolve<IKeyStore>(OAuth2InjectionToken.KeyStore) :
            new KeyRepositoryAdapter(dataSource, {
                secretsCipher: config.secretsEncryptionKey ?
                    new SymmetricCipher(config.secretsEncryptionKey) :
                    null,
            });
        const cipher = container.has(OAuth2InjectionToken.RealmCipher) ?
            container.resolve<IRealmCipher>(OAuth2InjectionToken.RealmCipher) :
            new RealmCipher({ keyStore });

        const realmRepairer = new ProvisioningRealmRepairer(dataSource);

        const permissionSynchronizer = new PermissionProvisioningSynchronizer({
            repository: permissionRepository,
            realmRepairer,
            policyRepository,
            permissionPolicyRepository,
            pathRepository,
        });

        const roleSynchronizer = new RoleProvisioningSynchronizer({
            repository: roleRepository,
            realmRepairer,
            clientRepository,
            policyRepository,
            permissionRepository,
            pathRepository,
            globalPermissions: (data.permissions ?? [])
                .filter((entry) => !entry.attributes.realmId &&
                    !entry.attributes.clientId &&
                    !!entry.attributes.name)
                .map((entry) => entry.attributes.name as string),
            rolePermissionRepository: new RolePermissionRepositoryAdapter(
                container.resolve<Repository<RolePermission>>(RolePermissionEntity),
            ),
        });

        const trustAnchorRepository = new TrustAnchorRepositoryAdapter(dataSource);
        const certificateIdentityRepository = new ClientCertificateIdentityRepositoryAdapter(
            container.resolve<Repository<ClientCertificateIdentity>>(ClientCertificateIdentityEntity),
        );

        const clientSynchronizer = new ClientProvisioningSynchronizer({
            clientRepository,
            pathRepository,
            cipher,
            clientRoleRepository: new ClientRoleRepositoryAdapter(
                container.resolve<Repository<ClientRole>>(ClientRoleEntity),
            ),
            clientPermissionRepository: new ClientPermissionRepositoryAdapter(
                container.resolve<Repository<ClientPermission>>(ClientPermissionEntity),
            ),
            clientScopeRepository,

            roleRepository,
            permissionRepository,
            policyRepository,
            scopeRepository,

            roleSynchronizer,
            permissionSynchronizer,
            policySynchronizer,
            certificateIdentitySynchronizer: new ClientCertificateIdentityProvisioningSynchronizer({
                repository: certificateIdentityRepository,
                trustAnchorRepository,
            }),
            tokenExchangeCapabilitySynchronizer: new ClientTokenExchangeCapabilityProvisioningSynchronizer({
                repository: new ClientTokenExchangeCapabilityRepositoryAdapter(
                    container.resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity),
                ),
            }),
        });

        const userSynchronizer = new UserProvisioningSynchronizer({
            userRepository: new UserRepositoryAdapter({
                repository: dataSource.getRepository(UserEntity),
                realmRepository,
            }, queryCache),
            userRoleRepository: new UserRoleRepositoryAdapter(
                container.resolve<Repository<UserRole>>(UserRoleEntity),
            ),
            userPermissionRepository: new UserPermissionRepositoryAdapter(
                container.resolve<Repository<UserPermission>>(UserPermissionEntity),
            ),

            clientRepository,
            roleRepository,
            permissionRepository,
            sessionManager: container.has(AuthenticationInjectionKey.SessionManager) ?
                container.resolve(AuthenticationInjectionKey.SessionManager) :
                undefined,
            pathRepository,
        });

        const scopeSynchronizer = new ScopeProvisioningSynchronizer({ repository: scopeRepository });
        const pathSynchronizer = new PathProvisioningSynchronizer({ repository: pathRepository });

        const realmSynchronizer = new RealmProvisioningSynchronizer({
            repository: new RealmRepositoryAdapter(realmRepository, queryCache),

            clientSynchronizer,
            roleSynchronizer,
            policySynchronizer,
            permissionSynchronizer,
            userSynchronizer,
            scopeSynchronizer,
            pathSynchronizer,
            trustAnchorSynchronizer: new TrustAnchorProvisioningSynchronizer({
                repository: trustAnchorRepository,
                eventService: container.resolve(DatabaseInjectionKey.EventService),
                logger,
            }),
        });

        const rootSynchronizer = new GraphProvisioningSynchronizer({
            pathSynchronizer,
            policySynchronizer,
            permissionSynchronizer,
            roleSynchronizer,
            realmSynchronizer,
            scopeSynchronizer,
        });

        await rootSynchronizer.synchronize(data);

        // ---------------------------------------------------------------
        // Per-realm system clients (web, admin-console, account-console).
        // Single provisioning mechanism: list every realm (incl.
        // pre-existing) and upsert its clients.
        // Idempotent; guarded on builtIn inside the provisioner.
        // ---------------------------------------------------------------
        const systemClientProvisioner = new SystemClientProvisioner({
            clientRepository,
            scopeRepository,
            clientScopeRepository,
            appOrigins: getAppOrigins(config),
            logger: container.resolve(LoggerInjectionKey),
        });

        // Eager key minting (plan 071 hybrid model): every realm — incl.
        // pre-existing ones — holds sig + enc keys after startup, so the
        // management API shows them without waiting for first use.
        const keyProvisioner = new KeyProvisioner({
            keyStore,
            logger: container.resolve(LoggerInjectionKey),
        });

        // Wildcard realm provisioning (plan 082): one shared instance for
        // the boot backfill below AND the runtime realm-create hook (the
        // realm controller factory resolves the DI key lazily), so the two
        // paths cannot drift. Registered only when a wildcard entry was
        // declared.
        let wildcardProvisioner : WildcardRealmProvisioner | undefined;

        if (container.has(ProvisioningInjectionKey.WildcardRealmProvisioner)) {
            container.unregister(ProvisioningInjectionKey.WildcardRealmProvisioner);
        }

        if (wildcardEntry) {
            wildcardProvisioner = new WildcardRealmProvisioner({
                relations: wildcardEntry.relations ?? {},
                relationsByRealmName: wildcardVariants,
                synchronizer: realmSynchronizer,
                assignDefaultPolicy: config.permissionsDefaultPolicyAssignment ?
                    (realm) => this.assignDefaultPolicy(dataSource, policyRepository, realm.id) :
                    undefined,
                logger: container.resolve(LoggerInjectionKey),
            });
            container.register(ProvisioningInjectionKey.WildcardRealmProvisioner, { useValue: wildcardProvisioner });
        }

        // ponytail: sequential on purpose. Wildcard and path provisioning run
        // repository transactions, better-sqlite3 shares one query runner,
        // and a pool-bound fan-out across realms has deadlocked before.
        const realms = await realmRepository.find();

        for (const realm of realms) {
            await systemClientProvisioner.ensureForRealm(realm);
            await keyProvisioner.ensureForRealm(realm);

            // Realms with an explicit entry were already covered by the
            // wildcard expansion inside the graph sync above.
            if (wildcardProvisioner && !wildcardProvisioner.hasExplicitEntry(realm)) {
                await wildcardProvisioner.ensureForRealm(realm);
            }
        }

        if (config.permissionsDefaultPolicyAssignment) {
            await this.assignDefaultPolicy(dataSource, policyRepository);
        }
    }

    protected async assignDefaultPolicy(
        dataSource: DataSource,
        policyRepository: PolicyRepositoryAdapter,
        realmId?: string,
    ): Promise<void> {
        const defaultPolicy = await policyRepository.findOneBy({
            name: SystemPolicyName.DEFAULT,
            realmId: null,
            clientId: null,
        });

        if (!defaultPolicy) {
            return;
        }

        const permissionRepo = dataSource.getRepository(PermissionEntity);
        const junctionRepo = dataSource.getRepository(PermissionPolicyEntity);

        const permissions = await permissionRepo.find({
            select: { id: true, realmId: true },
            where: realmId ? { realmId } : {},
        });

        const bound = await junctionRepo.find({
            select: { permissionId: true },
            where: realmId ? { permission: { realmId } } : {},
        });
        const boundIds = new Set(bound.map((row) => row.permissionId));
        const missing = permissions.filter((permission) => !boundIds.has(permission.id));

        if (missing.length === 0) {
            return;
        }

        await junctionRepo.save(missing.map((permission) => junctionRepo.create({
            permissionId: permission.id,
            permissionRealmId: permission.realmId,
            policyId: defaultPolicy.id,
            policyRealmId: defaultPolicy.realmId,
        })), { chunk: 1000 });
    }
}
