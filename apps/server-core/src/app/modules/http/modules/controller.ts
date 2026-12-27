/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { IApp } from 'routup';
import { decorators } from '@routup/decorators';
import type {
    Client,
    ClientCertificateIdentity,
    ClientPermission,
    ClientRole,
    ClientScope,
    ClientTokenExchangeCapability,
    Path,
    Permission,
    PermissionPolicy,
    Realm,
    Role,
    RoleAttribute,
    RolePermission,
    Scope,
    User,
    UserAttribute,
    UserAuthenticator as UserAuthenticatorModel,
    UserPermission,
    UserRole,
} from '@authup/core-kit';
import type { EntityTarget, ObjectLiteral, Repository } from 'typeorm';
import { EntityType } from '@authup/core-kit';
import {
    ClientCertificateIdentityEntity,
    ClientEntity,
    ClientPermissionEntity,
    ClientRoleEntity,
    ClientScopeEntity,
    ClientTokenExchangeCapabilityEntity,
    EventAggregateEntity,
    EventEntity,
    IdentityProviderEntity,
    IdentityProviderRoleMappingEntity,
    KeyEntity,
    PathEntity,
    PermissionEntity,
    PermissionPolicyEntity,
    PolicyEntity,
    RealmEntity,
    RoleAttributeEntity,
    RoleEntity,
    RolePermissionEntity,
    ScopeEntity,
    SessionEntity,
    TrustAnchorEntity,
    UserAttributeEntity,
    UserAuthenticatorEntity,
    UserEntity,
    UserPermissionEntity,
    UserRoleEntity,
} from '../../../../adapters/database/domains/index.ts';
import { PolicyRepository } from '../../database/repositories/policy/index.ts';
import {
    ClientCertificateIdentityRepositoryAdapter,
    ClientPermissionRepositoryAdapter,
    ClientRepositoryAdapter,
    ClientRoleRepositoryAdapter,
    ClientScopeRepositoryAdapter,
    ClientTokenExchangeCapabilityRepositoryAdapter,
    DatabaseInjectionKey,
    EntityStatsRepositoryAdapter,
    EventAggregateRepositoryAdapter,
    IdentityProviderAccountRepositoryAdapter,
    IdentityProviderRoleMappingRepositoryAdapter,
    PathRepositoryAdapter,
    PermissionDatabaseProvider,
    PermissionPolicyRepositoryAdapter,
    PermissionRepositoryAdapter,
    PolicyRepositoryAdapter,
    RealmRepositoryAdapter,
    RoleAttributeRepositoryAdapter,
    RolePermissionRepositoryAdapter,
    RoleRepositoryAdapter,
    ScopeRepositoryAdapter,
    TrustAnchorRepositoryAdapter,
    UserAttributeRepositoryAdapter,
    UserAuthenticatorRepositoryAdapter,
    UserPermissionRepositoryAdapter,
    UserRepositoryAdapter,
    UserRoleRepositoryAdapter,
} from '../../database/index.ts';
import {
    ClientCertificateIdentityController,
    ClientController,
    ClientPermissionController,
    ClientRoleController,
    ClientScopeController,
    ClientTokenExchangeCapabilityController,
    ConsentController,
    EventController,
    IdentityProviderAccountController,
    IdentityProviderController,
    IdentityProviderRoleMappingController,
    KeyController,
    PathController,
    PermissionController,
    PermissionPolicyController,
    PolicyController,
    RealmController,
    RoleAttributeController,
    RoleController,
    RolePermissionController,
    ScopeController,
    SessionController,
    SessionTokenController,
    TrustAnchorController,
    UserAttributeController,
    UserAuthenticatorController,
    UserController,
    UserPermissionController,
    UserRoleController,
    useRequestEventContext,
} from '../../../../adapters/http/index.ts';
import {
    AccountController,
    ActivateController,
    AdminController,
    AuthZENController,
    AuthenticatorChallengeController,
    AuthorizationController,
    AuthorizeController,
    DeviceAuthorizationController,
    DeviceController,
    ForwardAuthController,
    JwkController,
    LogoutController,
    OpenIDController,
    PasswordForgotController,
    PasswordResetController,
    RegisterController,
    SchemaController,
    StatusController,
    TokenController,
    UserInfoController,
} from '../../../../adapters/http/controllers/index.ts';
import type { IContainer } from 'eldin';
import {
    AuthZENService,
    ClientCertificateIdentityService,
    ClientCertificateValidator,
    ClientPermissionService,
    ClientRoleService,
    ClientScopeService,
    ClientService,
    ClientTokenExchangeCapabilityService,
    ConsentService,
    CredentialsAuthenticator,
    EVENT_AGGREGATE_COLUMNS,
    type EntityStatsDefinition,
    EntityStatsService,
    IdentityProviderAccountService,
    IdentityProviderRoleMappingService,
    IdentityProviderService,
    KeyProvisioner,
    KeyService,
    LoginThrottleService,
    OAuth2AccessPolicyEvaluator,
    OAuth2AuthorizationCodeRedemptionManager,
    OAuth2AuthorizationGate,
    OAuth2ClientAuthenticator,
    OAuth2DeviceAuthorizationService,
    OAuth2DeviceCodeVerifier,
    OAuth2EndSessionService,
    OAuth2FederatedLoginService,
    OAuth2MfaLoginService,
    PasswordRecoveryService,
    PathService,
    PermissionCheckerService,
    PermissionPolicyService,
    PermissionService,
    PolicyCheckerService,
    PolicyService,
    RealmService,
    RegistrationService,
    RoleAttributeService,
    RolePermissionService,
    RoleService,
    ScopeService,
    SessionService,
    SessionTokenService,
    SystemClientProvisioner,
    TrustAnchorService,
    UserAttributeService,
    UserAuthenticator,
    UserAuthenticatorService,
    UserPermissionService,
    UserRoleService,
    UserService,
    clientSchema,
    eventSchema,
    identityProviderSchema,
    keySchema,
    pathSchema,
    permissionSchema,
    policySchema,
    realmSchema,
    resolveEventRawHorizonDays,
    roleSchema,
    scopeSchema,
    sessionSchema,
    translateEventAggregateQuery,
    translateEventAggregateRow,
    trustAnchorSchema,
    userSchema,
} from '../../../../core/index.ts';
import { AuthenticationInjectionKey } from '../../authentication/index.ts';
import { OAuth2InjectionToken } from '../../oauth2/index.ts';
import { LazyWildcardRealmProvisioner } from '../../provisioning/lazy-wildcard.ts';
import { IdentityInjectionKey, UserIdentityRepository } from '../../identity/index.ts';
import type { EventStatsGroups, EventStatsMetaExtra, StatusResponseFeatures } from '@authup/core-http-kit';
import type { Config } from '../../config/index.ts';
import { ConfigInjectionKey, getAppOrigins } from '../../config/index.ts';
import { CacheInjectionKey } from '../../cache/index.ts';
import { LoggerInjectionKey } from '../../logger/index.ts';
import { PolicyTypeRegistryInjectionKey } from '../../policy/index.ts';
import { MailInjectionKey, MailTemplateRendererInjectionKey } from '../../mail/index.ts';
import { MetricsInjectionKey } from '../../metrics/index.ts';
import { resolveURL } from '../../../../utils/index.ts';


export class HTTPControllerModule {
    async mount(router: IApp, container: IContainer): Promise<void> {
        const eventController = this.createEventController(container);
        const realmController = this.createRealmController(container);
        const roleController = this.createRoleController(container);
        const permissionController = await this.createPermissionController(container);
        const permissionPolicyController = this.createPermissionPolicyController(container);
        const clientController = this.createClientController(container);
        const clientPermissionController = this.createClientPermissionController(container);
        const clientRoleController = this.createClientRoleController(container);
        const clientScopeController = this.createClientScopeController(container);
        const clientCertificateIdentityController = this.createClientCertificateIdentityController(container);
        const clientTokenExchangeCapabilityController = this.createClientTokenExchangeCapabilityController(container);
        const roleAttributeController = this.createRoleAttributeController(container);
        const rolePermissionController = this.createRolePermissionController(container);
        const scopeController = this.createScopeController(container);
        const pathController = this.createPathController(container);
        const keyController = this.createKeyController(container);
        const trustAnchorController = this.createTrustAnchorController(container);
        const sessionController = this.createSessionController(container);
        const sessionTokenController = this.createSessionTokenController(container);
        const consentController = this.createConsentController(container);
        const identityProviderAccountController = this.createIdentityProviderAccountController(container);
        const userController = this.createUserController(container);
        const userAttributeController = this.createUserAttributeController(container);
        const userAuthenticatorController = this.createUserAuthenticatorController(container);
        const userPermissionController = this.createUserPermissionController(container);
        const userRoleController = this.createUserRoleController(container);
        const policyController = this.createPolicyController(container);
        const identityProviderRoleController = this.createIdentityProviderRoleController(container);

        router.use(decorators({
            controllers: [
                this.createAuthorize(container),
                this.createToken(container),
                this.createDeviceAuthorization(container),
                this.createDeviceController(container),
                this.createJwkController(container),
                this.createOpenIDController(container),
                this.createActivateController(container),
                this.createPasswordForgotController(container),
                this.createPasswordResetController(container),
                this.createRegisterController(container),
                this.createLogoutController(container),
                this.createAuthenticatorChallengeController(container),
                this.createUserInfoController(container),
                this.createAuthorizationController(container),
                this.createAuthZENController(container),
                ...this.createForwardAuthControllers(container),
                this.createAccountController(container),
                this.createAdminController(container),

                this.createSchemaController(container),
                this.createStatusController(container),

                clientController,
                clientPermissionController,
                clientRoleController,
                clientScopeController,
                clientCertificateIdentityController,
                clientTokenExchangeCapabilityController,
                consentController,
                eventController,
                identityProviderAccountController,
                identityProviderRoleController,
                this.createIdentityProvider(container),
                keyController,
                trustAnchorController,
                pathController,
                permissionController,
                permissionPolicyController,
                policyController,
                realmController,
                roleController,
                roleAttributeController,
                rolePermissionController,
                scopeController,
                sessionController,
                sessionTokenController,
                userController,
                userAttributeController,
                userAuthenticatorController,
                userPermissionController,
                userRoleController,
            ],
        }));
    }

    // ----------------------------------------------------

    /**
     * None while the endpoint is off, so it answers 404.
     */
    createForwardAuthControllers(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return config.forwardAuthEnabled ?
            [new ForwardAuthController({ logger: container.resolve(LoggerInjectionKey) })] :
            [];
    }

    createAuthorize(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        const codeIssuer = container.resolve(OAuth2InjectionToken.AuthorizationCodeIssuer);
        const codeRequestVerifier = container.resolve(OAuth2InjectionToken.AuthorizationCodeRequestVerifier);

        const sessionManager = container.resolve(AuthenticationInjectionKey.SessionManager);

        const eventService = container.resolve(DatabaseInjectionKey.EventService);
        const metrics = container.resolve(MetricsInjectionKey);

        return new AuthorizeController({
            options: {
                baseURL: config.publicUrl,
                authConsoleUrl: config.authConsole.url,
                features: this.buildUIFeatures(config),
                promptLoginMaxAge: config.promptLoginMaxAge,
                mfaFreshnessMaxAge: config.mfaFreshnessMaxAge,
            },

            codeIssuer,
            codeRequestVerifier,

            sessionManager,

            eventService,
            metrics,

            mfaChallengeProvider: this.resolveUserAuthenticatorService(container),
            accessPolicyEvaluator: this.resolveAccessPolicyEvaluator(container),

            consentService: this.createConsentService(container),
            logger: container.resolve(LoggerInjectionKey),
            realmRepository: new RealmRepositoryAdapter(
                container.resolve<Repository<Realm>>(RealmEntity),
                container.resolve(DatabaseInjectionKey.QueryCache),
            ),
        });
    }

    createToken(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const logger = container.resolve(LoggerInjectionKey);

        const sessionManager = container.resolve(AuthenticationInjectionKey.SessionManager);

        const codeVerifier = container.resolve(OAuth2InjectionToken.AuthorizationCodeVerifier);
        const deviceCodeVerifier = new OAuth2DeviceCodeVerifier({ repository: container.resolve(OAuth2InjectionToken.DeviceCodeRepository) });

        const accessTokenIssuer = container.resolve(OAuth2InjectionToken.AccessTokenIssuer);
        const refreshTokenIssuer = container.resolve(OAuth2InjectionToken.RefreshTokenIssuer);
        const openIdTokenIssuer = container.resolve(OAuth2InjectionToken.OpenIDTokenIssuer);
        const capabilityTokenIssuer = container.resolve(OAuth2InjectionToken.CapabilityTokenIssuer);
        const keyStore = container.resolve(OAuth2InjectionToken.KeyStore);

        const tokenRevoker = container.resolve(OAuth2InjectionToken.TokenRevoker);
        const tokenVerifier = container.resolve(OAuth2InjectionToken.TokenVerifier);
        const tokenRepository = container.resolve(OAuth2InjectionToken.TokenRepository);
        const sessionTokenRepository = container.resolve(OAuth2InjectionToken.SessionTokenRepository);

        const identityResolver = container.resolve(IdentityInjectionKey.Resolver);
        const identityProviderLdapCollectionAuthenticator = container.resolve(IdentityInjectionKey.ProviderLdapCollectionAuthenticator);

        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);

        const userAuthenticator = new CredentialsAuthenticator([
            identityProviderLdapCollectionAuthenticator,
            new UserAuthenticator(identityResolver),
        ]);

        const oauth2ClientAuthenticator = this.createOAuth2ClientAuthenticator(container);

        const eventService = container.resolve(DatabaseInjectionKey.EventService);
        const metrics = container.resolve(MetricsInjectionKey);

        const loginThrottleService = new LoginThrottleService({
            repository: container.resolve(DatabaseInjectionKey.EventRepository),
            cache: container.resolve(CacheInjectionKey),
            logger: container.resolve(LoggerInjectionKey),
            options: {
                enabled: config.loginAttemptThrottleEnabled,
                threshold: config.loginAttemptThreshold,
                windowSeconds: config.loginAttemptWindow,
            },
        });

        return new TokenController({
            codeRedemptionManager: new OAuth2AuthorizationCodeRedemptionManager({
                repository: container.resolve(OAuth2InjectionToken.AuthorizationCodeRepository),
                sessionTokenRepository,
                tokenRevoker,
            }),
            codeVerifier,
            deviceCodeVerifier,

            accessTokenIssuer,
            refreshTokenIssuer,
            openIdTokenIssuer,
            capabilityTokenIssuer,
            keyStore,

            tokenVerifier,
            tokenRevoker,
            tokenRepository,
            sessionTokenRepository,
            clientTokenExchangeCapabilityRepository: new ClientTokenExchangeCapabilityRepositoryAdapter(
                container.resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity),
            ),

            eventService,
            metrics,
            loginThrottleService,
            userAuthenticatorService: this.resolveUserAuthenticatorService(container),
            mfaLoginService: this.resolveMfaLoginService(container),
            accessPolicyEvaluator: this.resolveAccessPolicyEvaluator(container),

            tokenRefreshGracePeriod: config.tokenRefreshGracePeriod,
            logger,

            identityResolver,
            identityPermissionProvider,

            userAuthenticator,

            oauth2ClientAuthenticator,
            certificateSource: config.certificateSource,

            realmRepository: new RealmRepositoryAdapter(
                container.resolve<Repository<Realm>>(RealmEntity),
                container.resolve(DatabaseInjectionKey.QueryCache),
            ),

            sessionManager,
        });
    }

    createDeviceAuthorization(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        const service = new OAuth2DeviceAuthorizationService({
            repository: container.resolve(OAuth2InjectionToken.DeviceCodeRepository),
            clientRepository: container.resolve(OAuth2InjectionToken.ClientRepository),
            scopeRepository: container.resolve(OAuth2InjectionToken.ScopeRepository),
            gate: new OAuth2AuthorizationGate({
                sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
                mfaChallengeProvider: this.resolveUserAuthenticatorService(container),
                accessPolicyEvaluator: this.resolveAccessPolicyEvaluator(container),
                promptLoginMaxAge: config.promptLoginMaxAge,
                mfaFreshnessMaxAge: config.mfaFreshnessMaxAge,
            }),
            consentService: this.createConsentService(container),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            metrics: container.resolve(MetricsInjectionKey),
            logger: container.resolve(LoggerInjectionKey),
            requestContext: useRequestEventContext,
            options: { verificationUri: resolveURL(config.publicUrl, 'device') },
        });

        return new DeviceAuthorizationController({
            service,
            clientAuthenticator: this.createOAuth2ClientAuthenticator(container),
            realmRepository: new RealmRepositoryAdapter(
                container.resolve<Repository<Realm>>(RealmEntity),
                container.resolve(DatabaseInjectionKey.QueryCache),
            ),
            certificateSource: config.certificateSource,
        });
    }

    createDeviceController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new DeviceController({ options: { authConsoleUrl: config.authConsole.url } });
    }

    createOpenIDController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new OpenIDController({ baseURL: config.publicUrl });
    }

    createActivateController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new ActivateController({
            options: { authConsoleUrl: config.authConsole.url },
            service: this.createRegistrationService(container),
        });
    }

    createPasswordForgotController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new PasswordForgotController({
            options: { authConsoleUrl: config.authConsole.url },
            service: this.createPasswordRecoveryService(container),
        });
    }

    createPasswordResetController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new PasswordResetController({
            options: { authConsoleUrl: config.authConsole.url },
            service: this.createPasswordRecoveryService(container),
        });
    }

    createPasswordRecoveryService(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new UserRepositoryAdapter({
            repository: dataSource.getRepository(UserEntity),
            realmRepository,
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const mailClient = container.resolve(MailInjectionKey);
        const mailTemplateRenderer = container.resolve(MailTemplateRendererInjectionKey);

        return new PasswordRecoveryService({
            logger: container.resolve(LoggerInjectionKey),
            mailClient,
            mailTemplateRenderer,
            repository,
            realmRepository: new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache)),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            options: {
                passwordRecoveryEnabled: config.passwordRecoveryEnabled,
                emailVerificationEnabled: config.emailVerificationEnabled,
                publicUrl: config.publicUrl,
                passwordMinLength: config.passwordMinLength,
            },
        });
    }

    createRegisterController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new RegisterController({
            options: { authConsoleUrl: config.authConsole.url },
            service: this.createRegistrationService(container),
        });
    }

    createLogoutController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const tokenVerifier = container.resolve(OAuth2InjectionToken.TokenVerifier);
        const sessionManager = container.resolve(AuthenticationInjectionKey.SessionManager);
        const clientRepository = container.resolve(OAuth2InjectionToken.ClientRepository);
        const realmRepository = new RealmRepositoryAdapter(
            container.resolve<Repository<Realm>>(RealmEntity),
            container.resolve(DatabaseInjectionKey.QueryCache),
        );

        const endSessionService = new OAuth2EndSessionService({
            tokenVerifier,
            sessionManager,
            clientRepository,
            realmRepository,
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            hintGracePeriod: config.endSessionHintGracePeriod,
        });

        return new LogoutController({
            options: { authConsoleUrl: config.authConsole.url },
            endSessionService,
        });
    }

    createSchemaController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new SchemaController({ options: { enabled: config.querySchemaDiscoveryEnabled } });
    }

    createStatusController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new StatusController({
            options: {
                publicUrl: config.publicUrl,
                features: this.buildUIFeatures(config),
                endpoints: {
                    openidConfiguration: resolveURL(config.publicUrl, '.well-known/openid-configuration'),
                    authupConfiguration: resolveURL(config.publicUrl, '.well-known/authup-configuration'),
                    realms: resolveURL(config.publicUrl, 'realms'),
                    docs: config.middlewareSwagger ? resolveURL(config.publicUrl, 'docs') : null,
                    openapi: config.middlewareSwagger ? resolveURL(config.publicUrl, 'docs/openapi.json') : null,
                },
                consoles: {
                    admin: config.adminConsole.enabled ? config.adminConsole.url : null,
                    account: config.accountConsole.enabled ? config.accountConsole.url : null,
                    auth: config.authConsole.url,
                },
            },
        });
    }

    createAdminController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new AdminController({
            options: {
                baseURL: config.publicUrl,
                consoleUrl: config.adminConsole.url,
                enabled: config.adminConsole.enabled,
            },
            loginStore: container.resolve(OAuth2InjectionToken.ConsoleLoginStore),
            sessionRepository: container.resolve(AuthenticationInjectionKey.SessionRepository),
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            tokenVerifier: container.resolve(OAuth2InjectionToken.TokenVerifier),
            tokenRevoker: container.resolve(OAuth2InjectionToken.TokenRevoker),
            logger: container.resolve(LoggerInjectionKey),
        });
    }

    createAccountController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new AccountController({
            options: {
                baseURL: config.publicUrl,
                consoleUrl: config.accountConsole.url,
                enabled: config.accountConsole.enabled,
            },
            loginStore: container.resolve(OAuth2InjectionToken.ConsoleLoginStore),
            sessionRepository: container.resolve(AuthenticationInjectionKey.SessionRepository),
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            tokenVerifier: container.resolve(OAuth2InjectionToken.TokenVerifier),
            tokenRevoker: container.resolve(OAuth2InjectionToken.TokenRevoker),
            logger: container.resolve(LoggerInjectionKey),
        });
    }


    buildUIFeatures(config: Config) : StatusResponseFeatures {
        return {
            registration: config.registrationEnabled,
            passwordRecovery: config.passwordRecoveryEnabled,
            emailVerification: config.emailVerificationEnabled,
            accountConsole: config.accountConsole.enabled,
            adminConsole: config.adminConsole.enabled,
        };
    }

    createRegistrationService(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new UserRepositoryAdapter({
            repository: dataSource.getRepository(UserEntity),
            realmRepository,
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const mailClient = container.resolve(MailInjectionKey);
        const mailTemplateRenderer = container.resolve(MailTemplateRendererInjectionKey);

        return new RegistrationService({
            logger: container.resolve(LoggerInjectionKey),
            mailClient,
            mailTemplateRenderer,
            repository,
            realmRepository: new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache)),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            options: {
                registrationEnabled: config.registrationEnabled,
                emailVerificationEnabled: config.emailVerificationEnabled,
                publicUrl: config.publicUrl,
                passwordMinLength: config.passwordMinLength,
            },
        });
    }

    createIdentityProvider(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        const accountManager = container.resolve(IdentityInjectionKey.ProviderAccountManager);
        const linkStore = container.resolve(IdentityInjectionKey.ProviderAccountLinkStore);

        const codeRequestVerifier = container.resolve(OAuth2InjectionToken.AuthorizationCodeRequestVerifier);

        const stateManager = container.resolve(OAuth2InjectionToken.AuthorizationStateManager);

        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);

        const repository = container.resolve(IdentityInjectionKey.ProviderRepository);

        const logger = container.resolve(LoggerInjectionKey);
        const eventService = container.resolve(DatabaseInjectionKey.EventService);

        const loginService = new OAuth2FederatedLoginService({
            options: { baseURL: config.publicUrl },

            accountManager,
            realmRepository: new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache)),
            codeRequestVerifier,

            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            pendingLoginStore: container.resolve(OAuth2InjectionToken.FederatedLoginStore),
            accessTokenIssuer: container.resolve(OAuth2InjectionToken.AccessTokenIssuer),
            refreshTokenIssuer: container.resolve(OAuth2InjectionToken.RefreshTokenIssuer),

            accessPolicyEvaluator: this.resolveAccessPolicyEvaluator(container),
            eventService,
            metrics: container.resolve(MetricsInjectionKey),
            logger,
        });

        return new IdentityProviderController({
            options: {
                baseURL: config.publicUrl,
                accountConsoleUrl: config.accountConsole.url,
            },

            repository,
            service: new IdentityProviderService({
                repository,
                realmRepository: new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache)),
            }),
            accountManager,
            linkStore,

            codeRequestVerifier,
            stateManager,
            loginService,

            eventService,
            logger,
            statsService: this.createStatsService(container, IdentityProviderEntity, {
                type: EntityType.IDENTITY_PROVIDER,
                schema: identityProviderSchema,
            }),
        });
    }

    protected createClientRepository(container: IContainer) {
        return new ClientRepositoryAdapter({
            repository: container.resolve<Repository<Client>>(ClientEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        }, container.resolve(DatabaseInjectionKey.QueryCache));
    }

    createClientController(container: IContainer) {
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new ClientRepositoryAdapter({
            repository: container.resolve<Repository<Client>>(ClientEntity),
            realmRepository,
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const realmRepositoryAdapter = new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache));
        const service = new ClientService({
            repository,
            realmRepository: realmRepositoryAdapter,
            tokenExchangeCapabilityRepository: new ClientTokenExchangeCapabilityRepositoryAdapter(
                container.resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity),
            ),
            pathRepository: this.createPathRepository(container),
            cipher: container.resolve(OAuth2InjectionToken.RealmCipher),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            requestContext: useRequestEventContext,
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            permissionRepository: new PermissionRepositoryAdapter({
                repository: container.resolve<Repository<Permission>>(PermissionEntity),
                realmRepository,
            }),
            policyRepository: new PolicyRepositoryAdapter({
                repository: new PolicyRepository(container.resolve(DatabaseInjectionKey.DataSource)),
                realmRepository,
            }),
        });

        return new ClientController({
            service,
            repository,
            statsService: this.createStatsService(container, ClientEntity, {
                type: EntityType.CLIENT,
                schema: clientSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    private createPermissionRepository(container: IContainer): PermissionRepositoryAdapter {
        return new PermissionRepositoryAdapter({
            repository: container.resolve<Repository<Permission>>(PermissionEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        });
    }

    private createPathRepository(container: IContainer): PathRepositoryAdapter {
        return new PathRepositoryAdapter({
            repository: container.resolve<Repository<Path>>(PathEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        });
    }

    private createUserRepository(container: IContainer): UserRepositoryAdapter {
        return new UserRepositoryAdapter({
            repository: container.resolve<Repository<User>>(UserEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        }, container.resolve(DatabaseInjectionKey.QueryCache));
    }

    private createRoleRepository(container: IContainer): RoleRepositoryAdapter {
        return new RoleRepositoryAdapter({
            repository: container.resolve<Repository<Role>>(RoleEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        }, container.resolve(DatabaseInjectionKey.QueryCache));
    }

    async createPermissionController(container: IContainer) {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new PermissionRepositoryAdapter({
            repository: container.resolve<Repository<Permission>>(PermissionEntity),
            realmRepository,
        });

        const realmRepositoryAdapter = new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache));
        const roleRepository = new RoleRepositoryAdapter({
            repository: container.resolve<Repository<Role>>(RoleEntity),
            realmRepository,
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const rolePermissionRepository = new RolePermissionRepositoryAdapter(
            container.resolve<Repository<RolePermission>>(RolePermissionEntity),
        );
        const policyRepository = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(dataSource),
            realmRepository,
        });

        const permissionPolicyRepository = new PermissionPolicyRepositoryAdapter(
            container.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity),
        );

        const clientRepository = this.createClientRepository(container);
        const service = new PermissionService({
            repository,
            realmRepository: realmRepositoryAdapter,
            clientRepository,
            pathRepository: this.createPathRepository(container),
            roleRepository,
            rolePermissionRepository,
            policyRepository,
            permissionPolicyRepository,
        });

        const checkerService = this.createPermissionCheckerService(container);

        return new PermissionController({
            service,
            checkerService,
            statsService: this.createStatsService(container, PermissionEntity, {
                type: EntityType.PERMISSION,
                schema: permissionSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createRoleController(container: IContainer) {
        const realmRepository = new RealmRepositoryAdapter(
            container.resolve<Repository<Realm>>(RealmEntity),
            container.resolve(DatabaseInjectionKey.QueryCache),
        );
        const repository = new RoleRepositoryAdapter({
            repository: container.resolve<Repository<Role>>(RoleEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const service = new RoleService({
            repository,
            realmRepository,
            clientRepository: this.createClientRepository(container),
            pathRepository: this.createPathRepository(container),
        });

        return new RoleController({
            service,
            statsService: this.createStatsService(container, RoleEntity, {
                type: EntityType.ROLE,
                schema: roleSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createClientPermissionController(container: IContainer) {
        const repository = new ClientPermissionRepositoryAdapter(
            container.resolve<Repository<ClientPermission>>(ClientPermissionEntity),
        );
        const permissionRepository = this.createPermissionRepository(container);
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const service = new ClientPermissionService({
            repository,
            permissionRepository,
            identityPermissionProvider,
        });

        return new ClientPermissionController({ service });
    }

    createClientRoleController(container: IContainer) {
        const repository = new ClientRoleRepositoryAdapter(
            container.resolve<Repository<ClientRole>>(ClientRoleEntity),
        );
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const service = new ClientRoleService({
            repository,
            roleRepository: this.createRoleRepository(container),
            identityPermissionProvider,
        });

        return new ClientRoleController({ service });
    }

    createClientScopeController(container: IContainer) {
        const repository = new ClientScopeRepositoryAdapter(
            container.resolve<Repository<ClientScope>>(ClientScopeEntity),
        );
        const service = new ClientScopeService({ repository });

        return new ClientScopeController({ service });
    }

    createClientCertificateIdentityController(container: IContainer) {
        const repository = new ClientCertificateIdentityRepositoryAdapter(
            container.resolve<Repository<ClientCertificateIdentity>>(ClientCertificateIdentityEntity),
        );
        const service = new ClientCertificateIdentityService({
            repository,
            clientRepository: this.createClientRepository(container),
            tokenExchangeCapabilityRepository: new ClientTokenExchangeCapabilityRepositoryAdapter(
                container.resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity),
            ),
        });

        return new ClientCertificateIdentityController({ service });
    }

    createClientTokenExchangeCapabilityController(container: IContainer) {
        const repository = new ClientTokenExchangeCapabilityRepositoryAdapter(
            container.resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity),
        );
        const service = new ClientTokenExchangeCapabilityService({ repository });

        return new ClientTokenExchangeCapabilityController({ service });
    }

    createRoleAttributeController(container: IContainer) {
        const repository = new RoleAttributeRepositoryAdapter(
            container.resolve<Repository<RoleAttribute>>(RoleAttributeEntity),
        );
        const service = new RoleAttributeService({ repository, roleRepository: this.createRoleRepository(container) });

        return new RoleAttributeController({ service });
    }

    createRolePermissionController(container: IContainer) {
        const repository = new RolePermissionRepositoryAdapter(
            container.resolve<Repository<RolePermission>>(RolePermissionEntity),
        );
        const permissionRepository = this.createPermissionRepository(container);
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const service = new RolePermissionService({
            repository,
            permissionRepository,
            roleRepository: this.createRoleRepository(container),
            identityPermissionProvider,
        });

        return new RolePermissionController({ service });
    }

    createPermissionPolicyController(container: IContainer) {
        const repository = new PermissionPolicyRepositoryAdapter(
            container.resolve<Repository<PermissionPolicy>>(PermissionPolicyEntity),
        );
        const service = new PermissionPolicyService({
            repository,
            permissionRepository: this.createPermissionRepository(container),
        });

        return new PermissionPolicyController({ service });
    }

    createScopeController(container: IContainer) {
        const realmRepository = new RealmRepositoryAdapter(
            container.resolve<Repository<Realm>>(RealmEntity),
            container.resolve(DatabaseInjectionKey.QueryCache),
        );
        const repository = new ScopeRepositoryAdapter({
            repository: container.resolve<Repository<Scope>>(ScopeEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        });
        const service = new ScopeService({
            repository,
            realmRepository,
        });

        return new ScopeController({
            service,
            statsService: this.createStatsService(container, ScopeEntity, {
                type: EntityType.SCOPE,
                schema: scopeSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createPathController(container: IContainer) {
        const realmRepository = new RealmRepositoryAdapter(
            container.resolve<Repository<Realm>>(RealmEntity),
            container.resolve(DatabaseInjectionKey.QueryCache),
        );
        const repository = this.createPathRepository(container);
        const service = new PathService({
            repository,
            realmRepository,
        });

        return new PathController({
            service,
            statsService: this.createStatsService(container, PathEntity, {
                type: EntityType.PATH,
                schema: pathSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createKeyController(container: IContainer) {
        // the DI singleton carries the optional KEK cipher — never construct
        // a fresh adapter here.
        const service = new KeyService({
            repository: container.resolve(OAuth2InjectionToken.KeyStore),
            tokenRepository: container.resolve(OAuth2InjectionToken.TokenRepository),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            requestContext: useRequestEventContext,
        });

        return new KeyController({
            service,
            statsService: this.createStatsService(container, KeyEntity, {
                type: EntityType.KEY,
                schema: keySchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createTrustAnchorController(container: IContainer) {
        const repository = new TrustAnchorRepositoryAdapter(
            container.resolve(DatabaseInjectionKey.DataSource),
        );
        const service = new TrustAnchorService({
            repository,
            tokenExchangeCapabilityRepository: new ClientTokenExchangeCapabilityRepositoryAdapter(
                container.resolve<Repository<ClientTokenExchangeCapability>>(ClientTokenExchangeCapabilityEntity),
            ),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            requestContext: useRequestEventContext,
        });

        return new TrustAnchorController({
            service,
            statsService: this.createStatsService(container, TrustAnchorEntity, {
                type: EntityType.TRUST_ANCHOR,
                schema: trustAnchorSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createSessionTokenController(container: IContainer) {
        const repository = container.resolve(OAuth2InjectionToken.SessionTokenRepository);
        const tokenRepository = container.resolve(OAuth2InjectionToken.TokenRepository);
        const service = new SessionTokenService({ repository, tokenRepository });

        return new SessionTokenController({ service });
    }

    createSessionController(container: IContainer) {
        const repository = container.resolve(AuthenticationInjectionKey.SessionRepository);
        const service = new SessionService({
            repository,
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
        });
        const config = container.resolve(ConfigInjectionKey);

        return new SessionController({
            service,
            // Only `GET /sessions/@me/introspect` and the cookie-clearing half
            // of the `@me` delete use these (plan 088). Optional, so a minimal
            // graph still constructs the entity routes.
            baseURL: config.publicUrl,
            identityResolver: container.resolve(IdentityInjectionKey.Resolver),
            identityPermissionProvider: container.resolve(IdentityInjectionKey.PermissionProvider),
            sessionRepository: repository,
            logger: container.resolve(LoggerInjectionKey),
            statsService: this.createStatsService(container, SessionEntity, {
                type: EntityType.SESSION,
                schema: sessionSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    protected createConsentService(container: IContainer) : ConsentService {
        const repository = container.resolve(OAuth2InjectionToken.ConsentRepository);

        return new ConsentService({ repository });
    }

    createConsentController(container: IContainer) {
        return new ConsentController({ service: this.createConsentService(container) });
    }

    createIdentityProviderAccountController(container: IContainer) {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const service = new IdentityProviderAccountService({
            repository: new IdentityProviderAccountRepositoryAdapter(dataSource),
            userRepository: new UserIdentityRepository({
                repository: dataSource.getRepository(UserEntity),
                userPermissionRepository: container.resolve<Repository<UserPermission>>(UserPermissionEntity),
                userRoleRepository: container.resolve<Repository<UserRole>>(UserRoleEntity),
                cache: container.resolve(DatabaseInjectionKey.QueryCache),
                realmRepository: new RealmRepositoryAdapter(
                    container.resolve<Repository<Realm>>(RealmEntity),
                    container.resolve(DatabaseInjectionKey.QueryCache),
                ),
            }),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            requestContext: useRequestEventContext,
        });

        return new IdentityProviderAccountController({ service });
    }

    private accessPolicyEvaluator? : OAuth2AccessPolicyEvaluator;

    protected createOAuth2ClientAuthenticator(container: IContainer) : OAuth2ClientAuthenticator {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);

        return new OAuth2ClientAuthenticator({
            identityResolver: container.resolve(IdentityInjectionKey.Resolver),
            certificateValidator: new ClientCertificateValidator({
                trustAnchorRepository: new TrustAnchorRepositoryAdapter(dataSource),
                identityRepository: new ClientCertificateIdentityRepositoryAdapter(
                    container.resolve<Repository<ClientCertificateIdentity>>(ClientCertificateIdentityEntity),
                ),
                identityResolver: container.resolve(IdentityInjectionKey.Resolver),
            }),
            cipher: container.resolve(OAuth2InjectionToken.RealmCipher),
        });
    }

    protected resolveAccessPolicyEvaluator(container: IContainer) : OAuth2AccessPolicyEvaluator {
        if (this.accessPolicyEvaluator) {
            return this.accessPolicyEvaluator;
        }

        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);

        this.accessPolicyEvaluator = new OAuth2AccessPolicyEvaluator({
            policyProvider: new PolicyRepository(dataSource),
            policyTypes: container.resolve(PolicyTypeRegistryInjectionKey),
            logger: container.resolve(LoggerInjectionKey),
        });

        return this.accessPolicyEvaluator;
    }

    private userAuthenticatorService? : UserAuthenticatorService;

    protected resolveUserAuthenticatorService(container: IContainer) : UserAuthenticatorService {
        if (this.userAuthenticatorService) {
            return this.userAuthenticatorService;
        }

        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);

        const repository = new UserAuthenticatorRepositoryAdapter(
            container.resolve<Repository<UserAuthenticatorModel>>(UserAuthenticatorEntity),
        );
        const userRepository = new UserRepositoryAdapter({
            repository: dataSource.getRepository(UserEntity),
            realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
        }, container.resolve(DatabaseInjectionKey.QueryCache));

        let issuer : string | undefined;
        let webauthn : {
            rpId: string,
            rpName: string,
            origin: string
        } | undefined;

        try {
            const url = new URL(config.publicUrl);

            issuer = url.hostname;
            webauthn = {
                rpId: url.hostname,
                rpName: issuer,
                origin: url.origin,
            };
        } catch {
            issuer = undefined;
            webauthn = undefined;
        }

        this.userAuthenticatorService = new UserAuthenticatorService({
            repository,
            userRepository,
            cache: container.resolve(CacheInjectionKey),
            cipher: container.resolve(OAuth2InjectionToken.RealmCipher),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            requestContext: useRequestEventContext,
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            logger: container.resolve(LoggerInjectionKey),
            mailClient: container.resolve(MailInjectionKey),
            mailTemplateRenderer: container.resolve(MailTemplateRendererInjectionKey),
            options: {
                enabled: config.mfaEnabled,
                required: config.mfaRequired,
                issuer,
                webauthn,
            },
        });

        return this.userAuthenticatorService;
    }

    createUserAuthenticatorController(container: IContainer) {
        return new UserAuthenticatorController({ service: this.resolveUserAuthenticatorService(container) });
    }

    private mfaLoginService? : OAuth2MfaLoginService;

    protected resolveMfaLoginService(container: IContainer) : OAuth2MfaLoginService {
        if (this.mfaLoginService) {
            return this.mfaLoginService;
        }

        this.mfaLoginService = new OAuth2MfaLoginService({
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            ticketIssuer: container.resolve(OAuth2InjectionToken.MfaTokenIssuer),
            accessTokenIssuer: container.resolve(OAuth2InjectionToken.AccessTokenIssuer),
            refreshTokenIssuer: container.resolve(OAuth2InjectionToken.RefreshTokenIssuer),
            tokenRepository: container.resolve(OAuth2InjectionToken.TokenRepository),
            eventService: container.resolve(DatabaseInjectionKey.EventService),
            metrics: container.resolve(MetricsInjectionKey),
        });

        return this.mfaLoginService;
    }

    createAuthenticatorChallengeController(container: IContainer) {
        return new AuthenticatorChallengeController({
            service: this.resolveUserAuthenticatorService(container),
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            mfaLoginService: this.resolveMfaLoginService(container),
        });
    }

    /**
     * A `GET /<entity>/@stats` statistic over the entity's own table, cached
     * like every statistic and gated by the definition's `scope`.
     */
    protected createStatsService<
        G extends Record<string, any> = Record<string, unknown>,
        M extends Record<string, any> = Record<string, unknown>,
    >(
        container: IContainer,
        target: EntityTarget<ObjectLiteral>,
        definition: Omit<EntityStatsDefinition, 'repository'>,
    ): EntityStatsService<G, M> {
        return new EntityStatsService<G, M>({
            definition: {
                ...definition,
                repository: new EntityStatsRepositoryAdapter(
                    container.resolve(DatabaseInjectionKey.DataSource),
                    target,
                    definition.type,
                ),
            },
            cache: container.resolve(CacheInjectionKey),
        });
    }

    createEventController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const service = container.resolve(DatabaseInjectionKey.EventService);
        const aggregates = new EventAggregateRepositoryAdapter(container.resolve(DatabaseInjectionKey.DataSource));

        return new EventController({
            service,
            statsService: this.createStatsService<EventStatsGroups, EventStatsMetaExtra>(container, EventEntity, {
                type: EntityType.EVENT,
                schema: eventSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
                rawHorizonDays: (query) => resolveEventRawHorizonDays(query, {
                    retentionDays: config.eventLogRetentionDays,
                    entityRetentionDays: config.eventLogEntityRetentionDays,
                }),
                rollup: {
                    columns: EVENT_AGGREGATE_COLUMNS,
                    repository: new EntityStatsRepositoryAdapter(
                        container.resolve(DatabaseInjectionKey.DataSource),
                        EventAggregateEntity,
                        'eventAggregate',
                    ),
                    translate: translateEventAggregateQuery,
                    translateRow: translateEventAggregateRow,
                    horizonDays: () => config.eventLogAggregateRetentionDays,
                },
                // coverage only where the rollups can answer the read, so a
                // client never offers a window the server then refuses
                meta: async ({ routable }) => ({
                    enabled: config.eventLogEnabled !== false,
                    retentionDays: config.eventLogRetentionDays,
                    entityRetentionDays: config.eventLogEntityRetentionDays,
                    ...(routable ?
                        await aggregates.findCoverage() :
                        { aggregateFrom: null, entityAggregateFrom: null }),
                }),
            }),
        });
    }

    createUserService(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new UserRepositoryAdapter({
            repository: dataSource.getRepository(UserEntity),
            realmRepository,
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const realmRepositoryAdapter = new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache));

        return new UserService({
            repository,
            realmRepository: realmRepositoryAdapter,
            pathRepository: this.createPathRepository(container),
            passwordMinLength: config.passwordMinLength,
            sessionManager: container.resolve(AuthenticationInjectionKey.SessionManager),
            requestContext: useRequestEventContext,
        });
    }

    createUserController(container: IContainer) {
        const service = this.createUserService(container);

        return new UserController({
            service,
            statsService: this.createStatsService(container, UserEntity, {
                type: EntityType.USER,
                schema: userSchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createUserInfoController(container: IContainer) {
        return new UserInfoController({ claimsResolver: container.resolve(OAuth2InjectionToken.OpenIDClaimsResolver) });
    }

    createPermissionCheckerService(container: IContainer) {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const queryCache = container.resolve(DatabaseInjectionKey.QueryCache);

        return new PermissionCheckerService({
            repository: new PermissionRepositoryAdapter({
                repository: container.resolve<Repository<Permission>>(PermissionEntity),
                realmRepository: container.resolve<Repository<Realm>>(RealmEntity),
            }),
            realmRepository: new RealmRepositoryAdapter(container.resolve<Repository<Realm>>(RealmEntity), queryCache),
            clientRepository: this.createClientRepository(container),
            identityResolver: container.resolve(IdentityInjectionKey.Resolver),
            permissionProvider: new PermissionDatabaseProvider(dataSource, queryCache),
            identityPermissionProvider: container.resolve(IdentityInjectionKey.PermissionProvider),
            policyTypes: container.resolve(PolicyTypeRegistryInjectionKey),
        });
    }

    createAuthZENController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);

        return new AuthZENController({
            service: new AuthZENService({ checker: this.createPermissionCheckerService(container) }),
            publicUrl: config.publicUrl,
        });
    }

    createAuthorizationController(container: IContainer) {
        return new AuthorizationController({
            catalogRepository: new PermissionDatabaseProvider(
                container.resolve(DatabaseInjectionKey.DataSource),
                container.resolve(DatabaseInjectionKey.QueryCache),
            ),
            policyTypes: container.resolve(PolicyTypeRegistryInjectionKey),
            logger: container.resolve(LoggerInjectionKey),
        });
    }

    createUserAttributeController(container: IContainer) {
        const repository = new UserAttributeRepositoryAdapter(
            container.resolve<Repository<UserAttribute>>(UserAttributeEntity),
        );
        const service = new UserAttributeService({ repository, userRepository: this.createUserRepository(container) });

        return new UserAttributeController({ service });
    }

    createUserPermissionController(container: IContainer) {
        const repository = new UserPermissionRepositoryAdapter(
            container.resolve<Repository<UserPermission>>(UserPermissionEntity),
        );
        const permissionRepository = this.createPermissionRepository(container);
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const service = new UserPermissionService({
            repository,
            permissionRepository,
            identityPermissionProvider,
        });

        return new UserPermissionController({ service });
    }

    createUserRoleController(container: IContainer) {
        const repository = new UserRoleRepositoryAdapter(
            container.resolve<Repository<UserRole>>(UserRoleEntity),
        );
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const service = new UserRoleService({
            repository,
            roleRepository: this.createRoleRepository(container),
            identityPermissionProvider,
        });

        return new UserRoleController({ service });
    }

    createPolicyController(container: IContainer) {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new PolicyRepositoryAdapter({
            repository: new PolicyRepository(dataSource),
            realmRepository,
        });
        const realmRepositoryAdapter = new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache));
        const policyTypes = container.resolve(PolicyTypeRegistryInjectionKey);
        const clientRepository = this.createClientRepository(container);
        const service = new PolicyService({
            repository,
            realmRepository: realmRepositoryAdapter,
            clientRepository,
            pathRepository: this.createPathRepository(container),
            policyTypes,
        });
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const checkerService = new PolicyCheckerService({
            repository,
            treeProvider: new PolicyRepository(dataSource),
            realmRepository: realmRepositoryAdapter,
            clientRepository,
            identityResolver: container.resolve(IdentityInjectionKey.Resolver),
            identityPermissionProvider,
            policyTypes,
        });

        return new PolicyController({
            service,
            checkerService,
            statsService: this.createStatsService(container, PolicyEntity, {
                type: EntityType.POLICY,
                schema: policySchema,
                scope: (query, actor) => service.scopeRead(query, actor),
            }),
        });
    }

    createIdentityProviderRoleController(container: IContainer) {
        const repository = new IdentityProviderRoleMappingRepositoryAdapter(
            container.resolve<Repository<any>>(IdentityProviderRoleMappingEntity),
        );
        const roleRepository = this.createRoleRepository(container);
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);
        const service = new IdentityProviderRoleMappingService({
            repository,
            roleRepository,
            identityPermissionProvider,
        });

        return new IdentityProviderRoleMappingController({ service });
    }

    createJwkController(container: IContainer) {
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const repository = dataSource.getRepository(KeyEntity);

        return new JwkController({ repository });
    }

    createRealmController(container: IContainer) {
        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const realmRepository = container.resolve<Repository<Realm>>(RealmEntity);
        const repository = new RealmRepositoryAdapter(realmRepository, container.resolve(DatabaseInjectionKey.QueryCache));

        const clientRepository = new ClientRepositoryAdapter({
            repository: container.resolve<Repository<Client>>(ClientEntity),
            realmRepository,
        }, container.resolve(DatabaseInjectionKey.QueryCache));
        const logger = container.resolve(LoggerInjectionKey);
        const systemClientProvisioner = new SystemClientProvisioner({
            clientRepository,
            scopeRepository: new ScopeRepositoryAdapter({
                repository: container.resolve<Repository<Scope>>(ScopeEntity),
                realmRepository,
            }),
            clientScopeRepository: new ClientScopeRepositoryAdapter(
                container.resolve<Repository<ClientScope>>(ClientScopeEntity),
            ),
            appOrigins: getAppOrigins(config),
            logger,
        });
        const keyProvisioner = new KeyProvisioner({
            keyStore: container.resolve(OAuth2InjectionToken.KeyStore),
            logger,
        });

        const service = new RealmService({
            repository,
            realmProvisioners: [
                systemClientProvisioner,
                keyProvisioner,
                new LazyWildcardRealmProvisioner(container),
            ],
            logger,
        });
        const keyRepository = dataSource.getRepository(KeyEntity);

        return new RealmController({
            options: {
                baseURL: config.publicUrl,
                mtlsBaseURL: config.mtlsPublicUrl,
                clientCertificatesEnabled: config.certificateSource !== 'disabled',
                features: {
                    registrationEnabled: config.registrationEnabled,
                    passwordRecoveryEnabled: config.passwordRecoveryEnabled,
                    emailVerificationEnabled: config.emailVerificationEnabled,
                },
            },
            service,
            keyRepository,
            statsService: this.createStatsService(container, RealmEntity, {
                type: EntityType.REALM,
                schema: realmSchema,
                realmColumn: null,
            }),
        });
    }
}
