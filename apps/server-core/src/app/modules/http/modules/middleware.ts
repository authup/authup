/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { IApp } from 'routup';
import path from 'node:path';
import type { IContainer } from 'eldin';
import type { Repository } from 'typeorm';
import type { ClientCertificateIdentity, Realm, UserAuthenticator } from '@authup/core-kit';
import {
    buildBodyOptions,
    createAuthorizationMiddleware,
    createLoggerMiddleware,
    createRealmResolverMiddleware,
    createRequestEventContextMiddleware,
    createSwaggerMiddleware,
    registerBasicMiddleware,
    registerCorsMiddleware,
    registerErrorMiddleware,
    registerForwardAuthMethodMiddleware,
    registerIdentityRateLimitMiddleware,
    registerInternalHttpClientMiddleware,
    registerPrometheusMiddleware,
    registerPrometheusRoutingMarker,
    registerRateLimitMiddleware,
} from '../../../../adapters/http/index.ts';
import { HTTPInjectionKey } from '../constants.ts';
import { DIST_PATH } from '../../../../path.ts';
import { ClientCertificateValidator } from '../../../../core/index.ts';
import { computeSchemaRegistryHash } from '../../../../core/query/index.ts';
import { AuthenticationInjectionKey } from '../../authentication/index.ts';
import { ConfigInjectionKey } from '../../config/index.ts';
import { LoggerInjectionKey } from '../../logger/index.ts';
import { IdentityInjectionKey } from '../../identity/index.ts';
import { OAuth2InjectionToken } from '../../oauth2/index.ts';
import { PolicyTypeRegistryInjectionKey } from '../../policy/index.ts';
import { ClientCertificateIdentityEntity, RealmEntity, UserAuthenticatorEntity } from '../../../../adapters/database/domains/index.ts';
import {
    ClientCertificateIdentityRepositoryAdapter,
    RealmRepositoryAdapter,
    TrustAnchorRepositoryAdapter,
    UserAuthenticatorRepositoryAdapter,
} from '../../database/repositories/index.ts';
import {
    DatabaseInjectionKey,
    PermissionDatabaseProvider,
} from '../../database/index.ts';

export class HTTPMiddlewareModule {
    async mountBefore(router: IApp, container: IContainer): Promise<void> {
        // @routup/prometheus must be installed before any other plugin or
        // route so that its onion middleware can observe the full request
        // lifecycle (the v3 README is explicit on this).
        await this.mountPrometheus(router, container);
        await this.mountLogger(router, container);
        await this.mountForwardAuthMethod(router, container);
        await this.mountCors(router, container);
        await this.mountInternalHttpClient(router, container);
        await this.mountBasic(router, container);
        await this.mountRateLimit(router, container);

        // ahead of authorization, which resolves a Basic name in the route realm
        await this.mountRealmResolver(router, container);
        await this.mountAuthorization(router, container);
        await this.mountIdentityRateLimit(router, container);
        // after the last middleware that refuses a request, before every mount
        await this.mountPrometheusRoutingMarker(router, container);
        // after the second stage, which is the one that limits an anonymous
        // request: the first stage counts failed authentications alone
        await this.mountSwagger(router, container);
        await this.mountRequestEventContext(router);
    }


    async mountAfter(router: IApp, container: IContainer): Promise<void> {
        registerErrorMiddleware(router, { logger: container.resolve(LoggerInjectionKey) });
    }

    // ----------------------------------------------------
    async mountCors(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (!this.isEnabled(config.middlewareCors)) {
            return;
        }

        const options = this.transformBoolToEmptyObject(config.middlewareCors) ?? {};

        registerCorsMiddleware(router, options, { baseURL: config.publicUrl });
    }

    async mountForwardAuthMethod(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (config.forwardAuthEnabled) {
            registerForwardAuthMethodMiddleware(router);
        }
    }

    async mountLogger(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);
        const middleware = createLoggerMiddleware({
            env: config.env,
            logger: container.resolve(LoggerInjectionKey),
        });

        router.use(middleware);
    }

    async mountInternalHttpClient(router: IApp, container: IContainer): Promise<void> {
        if (!container.has(HTTPInjectionKey.InternalHttpClient)) {
            return;
        }

        registerInternalHttpClientMiddleware(router, () => container.resolve(HTTPInjectionKey.InternalHttpClient));
    }

    async mountBasic(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        registerBasicMiddleware(router, {
            body: buildBodyOptions(config.middlewareBody),
            cookie: config.middlewareCookie,
            query: config.middlewareQuery,
        });
    }

    async mountPrometheus(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (!this.isEnabled(config.middlewarePrometheus)) {
            return;
        }

        registerPrometheusMiddleware(router, this.transformBoolToEmptyObject(config.middlewarePrometheus));
    }

    async mountPrometheusRoutingMarker(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (!this.isEnabled(config.middlewarePrometheus)) {
            return;
        }

        registerPrometheusRoutingMarker(router);
    }

    async mountRateLimit(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (!this.isEnabled(config.middlewareRateLimit)) {
            return;
        }

        registerRateLimitMiddleware(router);
    }

    async mountIdentityRateLimit(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (!this.isEnabled(config.middlewareRateLimit)) {
            return;
        }

        registerIdentityRateLimitMiddleware(
            router,
            {
                anonymous: config.rateLimitAnonymousMax,
                user: config.rateLimitUserMax,
                client: config.rateLimitClientMax,
            },
            this.transformBoolToEmptyObject(config.middlewareRateLimit),
        );
    }

    async mountSwagger(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);

        if (!this.isEnabled(config.middlewareSwagger)) {
            return;
        }

        const middleware = createSwaggerMiddleware({
            documentPath: path.join(DIST_PATH, 'swagger.json'),
            baseURL: config.publicUrl,
            schemaHash: computeSchemaRegistryHash(),
            logger: container.resolve(LoggerInjectionKey),
        });

        if (!middleware) {
            return;
        }

        router.use('/docs', middleware);
    }

    async mountRealmResolver(router: IApp, container: IContainer): Promise<void> {
        const realmRepository = new RealmRepositoryAdapter(
            container.resolve<Repository<Realm>>(RealmEntity),
            container.resolve(DatabaseInjectionKey.QueryCache),
        );
        const middleware = createRealmResolverMiddleware({ realmRepository });

        // Mounted at /realms/:realmId/:nested so the middleware only fires on
        // nested-resource URLs (e.g. /realms/master/users/...). Bare
        // /realms/:id routes belong to RealmController (CRUD, openid-config,
        // jwks) and would otherwise 404 on PUT upserts where the realm
        // doesn't exist yet.
        router.use('/realms/:realmId/:nested', middleware);
    }

    async mountAuthorization(router: IApp, container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);

        const identityResolver = container.resolve(IdentityInjectionKey.Resolver);
        const sessionManager = container.resolve(AuthenticationInjectionKey.SessionManager);
        const sessionRepository = container.resolve(AuthenticationInjectionKey.SessionRepository);
        const oauth2TokenVerifier = container.resolve(OAuth2InjectionToken.TokenVerifier);
        const identityPermissionProvider = container.resolve(IdentityInjectionKey.PermissionProvider);

        const permissionProvider = new PermissionDatabaseProvider(
            dataSource,
            container.resolve(DatabaseInjectionKey.QueryCache),
        );

        const middleware = createAuthorizationMiddleware({
            identityResolver,
            identityPermissionProvider,
            permissionProvider,
            policyTypes: container.resolve(PolicyTypeRegistryInjectionKey),
            oauth2TokenVerifier,
            sessionManager,
            sessionRepository,
            cipher: container.resolve(OAuth2InjectionToken.RealmCipher),
            userAuthenticatorRepository: config.mfaEnabled ?
                new UserAuthenticatorRepositoryAdapter(
                    container.resolve<Repository<UserAuthenticator>>(UserAuthenticatorEntity),
                ) :
                undefined,
            forwardAuth: config.forwardAuthEnabled ?
                {
                    certificateValidator: new ClientCertificateValidator({
                        trustAnchorRepository: new TrustAnchorRepositoryAdapter(dataSource),
                        identityRepository: new ClientCertificateIdentityRepositoryAdapter(
                            container.resolve<Repository<ClientCertificateIdentity>>(ClientCertificateIdentityEntity),
                        ),
                        identityResolver,
                    }),
                    realmRepository: new RealmRepositoryAdapter(
                        container.resolve<Repository<Realm>>(RealmEntity),
                        container.resolve(DatabaseInjectionKey.QueryCache),
                    ),
                } :
                undefined,
            logger: container.resolve(LoggerInjectionKey),
            options: {
                clientAuthBasic: config.clientAuthBasic,
                userAuthBasic: config.userAuthBasic,
                certificateSource: config.certificateSource,
                baseURL: config.publicUrl,
            },
        });

        router.use(middleware);
    }

    async mountRequestEventContext(router: IApp): Promise<void> {
        // mounted immediately AFTER the authorization middleware — the
        // identity must already be resolved for actor attribution.
        router.use(createRequestEventContextMiddleware());
    }

    // ----------------------------------------------------

    private transformBoolToEmptyObject<T extends Record<string, any>>(
        input?: T | boolean,
    ) : T | undefined {
        if (typeof input === 'boolean') {
            return {} as T;
        }

        return input || {} as T;
    }

    private isEnabled<T>(input: T | boolean) {
        return typeof input !== 'boolean' || input === true;
    }
}
