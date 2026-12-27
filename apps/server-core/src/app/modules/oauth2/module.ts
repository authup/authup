/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { SymmetricCipher } from '@authup/server-kit';
import type { Repository } from 'typeorm';
import { CacheInjectionKey } from '../cache/index.ts';
import type { IContainer } from 'eldin';
import type { IModule, ModuleDependency } from 'orkos';
import { ModuleName } from '../constants.ts';
import { LoggerInjectionKey } from '../logger/index.ts';

import {
    ConsentRepositoryAdapter,
    ConsoleLoginStore,
    OAuth2AuthorizationCodeRepository,
    OAuth2AuthorizationStateRepository,
    OAuth2ClientRepository,
    OAuth2DeviceCodeRepository,
    OAuth2FederatedLoginStore,
    OAuth2ScopeRepository,
    OAuth2TokenRepository,
    SessionTokenRepositoryAdapter,
} from './repositories/index.ts';
import { KeyRepositoryAdapter, RealmRepositoryAdapter } from '../database/repositories/index.ts';
import {
    OAuth2AccessTokenIssuer,
    OAuth2AuthorizationCodeIssuer,
    OAuth2AuthorizationCodeRequestVerifier,
    OAuth2AuthorizationCodeVerifier,
    OAuth2AuthorizationStateManager,
    OAuth2CapabilityTokenIssuer,
    OAuth2MfaTokenIssuer,
    OAuth2OpenIDClaimsResolver,
    OAuth2OpenIDTokenIssuer,
    OAuth2RefreshTokenIssuer,
    OAuth2TokenClaimsResolver,
    OAuth2TokenRevoker,
    OAuth2TokenSigner,
    OAuth2TokenVerifier,
} from '../../../core/index.ts';
import { RealmCipher } from '../../../core/key/realm-cipher.ts';
import { OAuth2InjectionToken } from './constants.ts';
import { IdentityInjectionKey } from '../identity/index.ts';
import { ClientEntity, ClientScopeEntity, RealmEntity } from '../../../adapters/database/domains/index.ts';
import { ConfigInjectionKey } from '../config/index.ts';
import { DatabaseInjectionKey } from '../database/index.ts';

export class OAuth2Module implements IModule {
    readonly name: string;

    readonly dependencies: (string | ModuleDependency)[];

    constructor() {
        this.name = ModuleName.OAUTH2;
        this.dependencies = [
            ModuleName.DATABASE,
            ModuleName.CACHE,
            ModuleName.CONFIG,
            // the grants need it, the worker (key store and signer only) does not
            { name: ModuleName.IDENTITY, optional: true },
        ];
    }

    async setup(container: IContainer) : Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        container.register(OAuth2InjectionToken.ClientRepository, {
            useFactory: (c) => {
                const repository = c.resolve<Repository<ClientEntity>>(ClientEntity);

                return new OAuth2ClientRepository(
                    repository,
                    new RealmRepositoryAdapter(c.resolve(RealmEntity), c.resolve(DatabaseInjectionKey.QueryCache)),
                );
            },
        });

        container.register(OAuth2InjectionToken.ScopeRepository, {
            useFactory: (c) => {
                const repository = c.resolve<Repository<ClientScopeEntity>>(ClientScopeEntity);

                return new OAuth2ScopeRepository(repository);
            },
        });

        container.register(OAuth2InjectionToken.AuthorizationCodeRepository, {
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new OAuth2AuthorizationCodeRepository(cache);
            },
        });

        container.register(OAuth2InjectionToken.AuthorizationStateRepository, {
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new OAuth2AuthorizationStateRepository(cache);
            },
        });

        container.register(OAuth2InjectionToken.TokenRepository, {
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new OAuth2TokenRepository(cache, {
                    keyInactiveMaxAge: Math.max(
                        config.tokenRefreshMaxAge,
                        config.tokenAccessMaxAge,
                        config.mfaTicketMaxAge,
                    ),
                });
            },
        });

        container.register(OAuth2InjectionToken.SessionTokenRepository, {
            useFactory: (c) => new SessionTokenRepositoryAdapter(
                c.resolve(DatabaseInjectionKey.DataSource),
            ),
        });

        container.register(OAuth2InjectionToken.ConsentRepository, {
            useFactory: (c) => new ConsentRepositoryAdapter(
                c.resolve(DatabaseInjectionKey.DataSource),
                c.resolve(DatabaseInjectionKey.QueryCache),
            ),
        });

        container.register(OAuth2InjectionToken.KeyStore, {
            // todo: cache use here
            useFactory: (c) => {
                const config = c.resolve(ConfigInjectionKey);

                let secretsCipher : SymmetricCipher | null = null;

                if (config.secretsEncryptionKey) {
                    secretsCipher = new SymmetricCipher(config.secretsEncryptionKey);
                } else if (config.env === 'production') {
                    // parity posture without a KEK (Keycloak/authentik store key
                    // material plaintext too) — but say so once, loudly.
                    const logger = c.resolve(LoggerInjectionKey);

                    logger.warn(
                        'The realm key store persists key material unwrapped; ' +
                        'set SECRETS_ENCRYPTION_KEY to wrap it at rest.',
                    );
                }

                return new KeyRepositoryAdapter(c.resolve(DatabaseInjectionKey.DataSource), { secretsCipher });
            },
        });

        container.register(OAuth2InjectionToken.RealmCipher, {
            useFactory: (c) => {
                const keyStore = c.resolve(OAuth2InjectionToken.KeyStore);

                return new RealmCipher({ keyStore });
            },
        });

        container.register(OAuth2InjectionToken.TokenSigner, {
            useFactory: (c) => {
                const keyStore = c.resolve(OAuth2InjectionToken.KeyStore);

                return new OAuth2TokenSigner(keyStore);
            },
        });

        // authorization code issuer
        container.register(OAuth2InjectionToken.AuthorizationCodeIssuer, {
            useFactory: (c) => {
                const codeRepository = c.resolve(OAuth2InjectionToken.AuthorizationCodeRepository);

                return new OAuth2AuthorizationCodeIssuer(codeRepository);
            },
        });
        container.register(OAuth2InjectionToken.AuthorizationCodeVerifier, {
            useFactory: (c) => {
                const codeRepository = c.resolve(OAuth2InjectionToken.AuthorizationCodeRepository);

                return new OAuth2AuthorizationCodeVerifier(codeRepository);
            },
        });

        // authorization code request verifier
        container.register(OAuth2InjectionToken.AuthorizationCodeRequestVerifier, {
            useFactory: (c) => {
                const clientRepository = c.resolve(OAuth2InjectionToken.ClientRepository);
                const clientScopeRepository = c.resolve(OAuth2InjectionToken.ScopeRepository);

                return new OAuth2AuthorizationCodeRequestVerifier({
                    clientRepository,
                    scopeRepository: clientScopeRepository,
                });
            },
        });

        container.register(OAuth2InjectionToken.AuthorizationStateManager, {
            useFactory: (c) => {
                const stateRepository = c.resolve(OAuth2InjectionToken.AuthorizationStateRepository);

                return new OAuth2AuthorizationStateManager(stateRepository);
            },
        });

        container.register(OAuth2InjectionToken.ConsoleLoginStore, {
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new ConsoleLoginStore(cache);
            },
        });

        container.register(OAuth2InjectionToken.FederatedLoginStore, {
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new OAuth2FederatedLoginStore(cache);
            },
        });

        container.register(OAuth2InjectionToken.DeviceCodeRepository, {
            useFactory: (c) => {
                const cache = c.resolve(CacheInjectionKey);

                return new OAuth2DeviceCodeRepository(cache);
            },
        });

        // token revoker
        container.register(OAuth2InjectionToken.TokenRevoker, {
            useFactory: (c) => {
                const tokenRepository = c.resolve(OAuth2InjectionToken.TokenRepository);
                const sessionTokenRepository = c.resolve(OAuth2InjectionToken.SessionTokenRepository);

                return new OAuth2TokenRevoker(tokenRepository, sessionTokenRepository);
            },
        });

        // token verifier
        container.register(OAuth2InjectionToken.TokenVerifier, {
            useFactory: (c) => {
                const keyStore = c.resolve(OAuth2InjectionToken.KeyStore);
                const tokenRepository = c.resolve(OAuth2InjectionToken.TokenRepository);

                return new OAuth2TokenVerifier(keyStore, tokenRepository);
            },
        });

        // token claims resolver
        container.register(OAuth2InjectionToken.TokenClaimsResolver, {
            useFactory: (c) => new OAuth2TokenClaimsResolver({
                identityResolver: c.resolve(IdentityInjectionKey.Resolver),
                realmRepository: new RealmRepositoryAdapter(c.resolve(RealmEntity), c.resolve(DatabaseInjectionKey.QueryCache)),
                identityRoleProvider: c.resolve(IdentityInjectionKey.RoleProvider),
            }),
        });

        // access token issuer
        container.register(OAuth2InjectionToken.AccessTokenIssuer, {
            useFactory: (c) => {
                const tokenRepository = c.resolve(OAuth2InjectionToken.TokenRepository);
                const tokenSigner = c.resolve(OAuth2InjectionToken.TokenSigner);
                const sessionTokenRepository = c.resolve(OAuth2InjectionToken.SessionTokenRepository);

                return new OAuth2AccessTokenIssuer(
                    tokenRepository,
                    tokenSigner,
                    {
                        maxAge: config.tokenAccessMaxAge,
                        issuer: config.publicUrl,
                    },
                    sessionTokenRepository,
                    c.resolve(OAuth2InjectionToken.TokenClaimsResolver),
                );
            },
        });

        // capability token issuer (RFC 8693)
        container.register(OAuth2InjectionToken.CapabilityTokenIssuer, {
            useFactory: (c) => new OAuth2CapabilityTokenIssuer(
                c.resolve(OAuth2InjectionToken.TokenSigner),
                { issuer: config.publicUrl },
                c.resolve(LoggerInjectionKey),
            ),
        });

        // mfa login-ticket issuer
        container.register(OAuth2InjectionToken.MfaTokenIssuer, {
            useFactory: (c) => {
                const tokenRepository = c.resolve(OAuth2InjectionToken.TokenRepository);
                const tokenSigner = c.resolve(OAuth2InjectionToken.TokenSigner);

                return new OAuth2MfaTokenIssuer(
                    tokenRepository,
                    tokenSigner,
                    {
                        maxAge: config.mfaTicketMaxAge,
                        issuer: config.publicUrl,
                    },
                );
            },
        });

        // refresh token issuer
        container.register(OAuth2InjectionToken.RefreshTokenIssuer, {
            useFactory: (c) => {
                const tokenRepository = c.resolve(OAuth2InjectionToken.TokenRepository);
                const tokenSigner = c.resolve(OAuth2InjectionToken.TokenSigner);
                const sessionTokenRepository = c.resolve(OAuth2InjectionToken.SessionTokenRepository);

                return new OAuth2RefreshTokenIssuer(
                    tokenRepository,
                    tokenSigner,
                    {
                        maxAge: config.tokenRefreshMaxAge,
                        issuer: config.publicUrl,
                    },
                    sessionTokenRepository,
                    c.resolve(OAuth2InjectionToken.TokenClaimsResolver),
                );
            },
        });

        container.register(OAuth2InjectionToken.OpenIDClaimsResolver, {
            useFactory: (c) => {
                const identityRoleProvider = c.resolve(IdentityInjectionKey.RoleProvider);

                return new OAuth2OpenIDClaimsResolver({ identityRoleProvider });
            },
        });

        // open-id token issuer
        container.register(OAuth2InjectionToken.OpenIDTokenIssuer, {
            useFactory: (c) => {
                const repository = c.resolve(OAuth2InjectionToken.TokenRepository);
                const signer = c.resolve(OAuth2InjectionToken.TokenSigner);
                const identityResolver = c.resolve(IdentityInjectionKey.Resolver);

                return new OAuth2OpenIDTokenIssuer({
                    repository,
                    signer,

                    identityResolver,
                    claimsResolver: c.resolve(OAuth2InjectionToken.OpenIDClaimsResolver),

                    options: {
                        // todo: own constant here
                        maxAge: config.tokenAccessMaxAge,
                        issuer: config.publicUrl,
                    },
                });
            },
        });
    }
}
