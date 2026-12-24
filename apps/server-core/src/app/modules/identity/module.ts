/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    Client,
    Path,
    Realm,
    Role,
    UserPermission,
    UserRole,
} from '@authup/core-kit';
import type { Repository } from 'typeorm';
import {
    ClientIdentityRepository,
    IdentityProviderAccountLinkStore,
    IdentityProviderAttributeMappingRepository,
    IdentityProviderPermissionMappingRepository,
    IdentityProviderRoleMappingRepository,
    UserIdentityRepository,
} from './repositories/index.ts';
import {
    DatabaseInjectionKey,
    IdentityProviderAccountRepositoryAdapter,
    IdentityProviderRepositoryAdapter,
} from '../database/index.ts';
import {
    ClientEntity,
    IdentityProviderEntity,
    PathEntity,
    RealmEntity,
    RoleEntity,
    UserEntity,
    UserPermissionEntity,
    UserRoleEntity,
} from '../../../adapters/database/domains/index.ts';
import { PolicyRepository } from '../database/repositories/policy/index.ts';
import {
    ClientRepositoryAdapter,
    PathRepositoryAdapter,
    RealmRepositoryAdapter,
    RoleRepositoryAdapter,
    UserRepositoryAdapter,
} from '../database/repositories/index.ts';
import type { IContainer } from 'eldin';
import {
    IdentityPermissionProvider,
    IdentityProviderAccountManager,
    IdentityProviderAttributeMapper,
    IdentityProviderLdapCollectionAuthenticator,
    IdentityProviderPermissionMapper,
    IdentityProviderRoleMapper,
    IdentityResolver,
    IdentityRoleProvider,
    OAuth2AccessPolicyEvaluator,
} from '../../../core/index.ts';
import { LDAPInjectionKey } from '../ldap/index.ts';
import { OAuth2InjectionToken } from '../oauth2/constants.ts';
import { LoggerInjectionKey } from '../logger/index.ts';
import { PolicyTypeRegistryInjectionKey } from '../policy/index.ts';
import { CacheInjectionKey } from '../cache/index.ts';

import type { IModule } from 'orkos';
import { ModuleName } from '../constants.ts';
import { IdentityInjectionKey } from './constants.ts';

export class IdentityModule implements IModule {
    readonly name: string;

    readonly dependencies: string[];

    constructor() {
        this.name = ModuleName.IDENTITY;
        this.dependencies = [ModuleName.DATABASE, ModuleName.POLICY];
    }

    async setup(container: IContainer): Promise<void> {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);

        const queryCache = container.resolve(DatabaseInjectionKey.QueryCache);

        const realmRepositoryAdapter = new RealmRepositoryAdapter(realmRepository, queryCache);

        const clientRepository = new ClientIdentityRepository(
            container.resolve<Repository<Client>>(ClientEntity),
            queryCache,
            realmRepositoryAdapter,
        );
        const userRepository = new UserIdentityRepository({
            repository: dataSource.getRepository(UserEntity),
            userPermissionRepository: container.resolve<Repository<UserPermission>>(UserPermissionEntity),
            userRoleRepository: container.resolve<Repository<UserRole>>(UserRoleEntity),
            cache: queryCache,
            realmRepository: realmRepositoryAdapter,
        });

        container.register(IdentityInjectionKey.Resolver, {
            useFactory: () => new IdentityResolver({
                clientRepository,
                userRepository,
            }),
        });

        // ---------------------------------------------

        const clientRepositoryAdapter = new ClientRepositoryAdapter({
            repository: container.resolve<Repository<Client>>(ClientEntity),
            realmRepository,
        }, queryCache);
        const userRepositoryAdapter = new UserRepositoryAdapter({
            repository: dataSource.getRepository(UserEntity),
            realmRepository,
        }, queryCache);
        const roleRepositoryAdapter = new RoleRepositoryAdapter({
            repository: container.resolve<Repository<Role>>(RoleEntity),
            realmRepository,
        }, queryCache);

        container.register(IdentityInjectionKey.RoleProvider, {
            useFactory: () => new IdentityRoleProvider({
                clientRepository: clientRepositoryAdapter,
                userRepository: userRepositoryAdapter,
            }),
        });

        container.register(IdentityInjectionKey.PermissionProvider, {
            useFactory: (c) => new IdentityPermissionProvider({
                clientRepository: clientRepositoryAdapter,
                userRepository: userRepositoryAdapter,
                roleRepository: roleRepositoryAdapter,
                roleProvider: c.resolve(IdentityInjectionKey.RoleProvider),
            }),
        });

        // ---------------------------------------------

        const attributeMapperRepository = new IdentityProviderAttributeMappingRepository(dataSource);
        const attributeMapper = new IdentityProviderAttributeMapper(attributeMapperRepository);

        const roleMapperFinder = new IdentityProviderRoleMappingRepository(dataSource);
        const roleMapper = new IdentityProviderRoleMapper(roleMapperFinder);

        const permissionMapperRepository = new IdentityProviderPermissionMappingRepository(dataSource);
        const permissionMapper = new IdentityProviderPermissionMapper(permissionMapperRepository);

        const providerAccountRepository = new IdentityProviderAccountRepositoryAdapter(dataSource);
        const pathRepository = new PathRepositoryAdapter({
            repository: container.resolve<Repository<Path>>(PathEntity),
            realmRepository,
        });

        container.register(IdentityInjectionKey.ProviderAccountManager, {
            useFactory: (c) => new IdentityProviderAccountManager({
                repository: providerAccountRepository,
                userRepository,
                pathRepository,
                attributeMapper,
                roleMapper,
                permissionMapper,
                // Built inside the factory, the way the controller factory
                // builds the one behind the client access policy: the
                // evaluator has no token of its own.
                enrollmentPolicyEvaluator: new OAuth2AccessPolicyEvaluator({
                    policyProvider: new PolicyRepository(dataSource),
                    policyTypes: c.resolve(PolicyTypeRegistryInjectionKey),
                    logger: c.resolve(LoggerInjectionKey),
                }),
                logger: c.resolve(LoggerInjectionKey),
            }),
        });

        container.register(IdentityInjectionKey.ProviderAccountLinkStore, {
            // lazy: the cache module is not a declared dependency of this
            // one, and a factory only runs once something resolves the store
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new IdentityProviderAccountLinkStore(cache);
            },
        });

        // ---------------------------------------------

        // Resolved lazily: the realm cipher that protects the provider
        // secrets at rest is registered by the oauth2 module, which is set
        // up after this one, so it can only be looked up on first use.
        container.register(IdentityInjectionKey.ProviderRepository, {
            useFactory: (c) => new IdentityProviderRepositoryAdapter({
                repository: dataSource.getRepository(IdentityProviderEntity),
                realmRepository: c.resolve<Repository<Realm>>(RealmEntity),
                cipher: c.has(OAuth2InjectionToken.RealmCipher) ?
                    c.resolve(OAuth2InjectionToken.RealmCipher) :
                    undefined,
            }),
        });
        container.register(IdentityInjectionKey.ProviderLdapCollectionAuthenticator, {
            useFactory: (c) => new IdentityProviderLdapCollectionAuthenticator({
                repository: c.resolve(IdentityInjectionKey.ProviderRepository),
                accountManager: c.resolve(IdentityInjectionKey.ProviderAccountManager),
                clientFactory: c.resolve(LDAPInjectionKey.ClientFactory),
                logger: c.resolve(LoggerInjectionKey),
            }),
        });
    }
}
