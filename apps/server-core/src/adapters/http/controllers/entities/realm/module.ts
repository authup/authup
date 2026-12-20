/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    DBody,
    DConsumes,
    DContext,
    DController,
    DDelete,
    DGet,
    DPath,
    DPost,
    DPut,
    DReturns,
    DStatus,
    DTags,
} from '@routup/decorators';
import { LOCALE_CODES } from '@authup/i18n';
import type { OAuth2JsonWebKey, OpenIDProviderMetadata } from '@authup/specs';
import {
    JWTAlgorithm,
    OAuth2AuthenticationContextClass,
    OAuth2AuthorizationCodeChallengeMethod,
    OAuth2AuthorizationPrompt,
    OAuth2AuthorizationResponseType,
    OAuth2TokenGrant,
    OAuth2UIColorMode,
} from '@authup/specs';
import type { IAppEvent } from 'routup';
import { useRequestQuery } from '@routup/basic/query';
import type { Repository } from 'typeorm';
import type {
    EntityCollectionResponse,
    EntityRecordResponse,
    EntityStatsResponse,
    RealmCreatePayload,
    RealmRecordResponse,
    RealmSavePayload,
    RealmUpdatePayload,
} from '@authup/core-http-kit';
import type { Realm, RealmFeatures } from '@authup/core-kit';
import { EntityType, ScopeName } from '@authup/core-kit';
import type { IEntityStatsService, IRealmService  } from '../../../../../core/index.ts';
import {
    OPENID_CLAIMS_SUPPORTED,
    RECORD_QUERY_PARAMETERS,
    STATS_QUERY_PARAMETERS,
    describeQuerySchema,
    realmSchema,
    resolveRealmFeatures,
} from '../../../../../core/index.ts';
import type { KeyEntity } from '../../../../database/domains/index.ts';
import { getJwkRouteHandler, getJwksRouteHandler } from '../../workflows/index.ts';
import { DQuerySchema } from '../../../decorators/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import { buildActorContext } from '../../../request/index.ts';
import { buildRealmEndpoints, resolveURL } from '../../../../../utils/index.ts';
import { serveEntityStats } from '../stats.ts';

export type RealmControllerOptions = {
    baseURL: string,
    mtlsBaseURL?: string | null,
    clientCertificatesEnabled?: boolean,
    /**
     * The deployment's workflow flags, which a realm may narrow.
     */
    features: RealmFeatures,
};

export type RealmControllerContext = {
    statsService: IEntityStatsService,
    options: RealmControllerOptions,
    service: IRealmService,
    keyRepository: Repository<KeyEntity>,
};

@DTags('realm')
@DConsumes('application/json', 'application/x-www-form-urlencoded')
@DController('/realms')
export class RealmController {
    protected options: RealmControllerOptions;

    protected service: IRealmService;

    protected keyRepository: Repository<KeyEntity>;

    protected statsService: IEntityStatsService;

    constructor(ctx: RealmControllerContext) {
        this.statsService = ctx.statsService;
        this.options = ctx.options;
        this.service = ctx.service;
        this.keyRepository = ctx.keyRepository;
    }

    /**
     * Declared before the record read on purpose: `/:id` would otherwise
     * take the `@stats` segment as an id.
     */
    @DQuerySchema(EntityType.REALM, 'stats')
    @DGet('/@stats', [])
    async getStats(
        @DContext() event: IAppEvent,
    ): Promise<EntityStatsResponse> {
        return serveEntityStats(
            event,
            this.statsService,
            describeQuerySchema(realmSchema, STATS_QUERY_PARAMETERS),
        );
    }

    @DQuerySchema(EntityType.REALM, 'collection')
    @DGet('', [])
    async getMany(
        @DContext() event: IAppEvent,
    ): Promise<EntityCollectionResponse<Realm>> {
        const {
            data,
            meta,
        } = await this.service.getMany(useRequestQuery(event));

        return {
            data,
            meta: {
                ...meta,
                schema: describeQuerySchema(realmSchema),
            },
        };
    }

    @DPost('', [ForceLoggedInMiddleware])
    @DStatus(201)
    async add(
        @DBody() data: RealmCreatePayload,
        @DContext() event: IAppEvent,
    ) : Promise<EntityRecordResponse<Realm>> {
        const actor = buildActorContext(event);
        const entity = await this.service.create(data, actor);

        return { data: entity, meta: {} };
    }

    @DQuerySchema(EntityType.REALM, 'record')
    @DGet('/:id', [])
    async get(@DPath('id') id: string): Promise<RealmRecordResponse> {
        const entity = await this.service.getOne(id);

        return {
            data: entity,
            meta: {
                schema: describeQuerySchema(realmSchema, RECORD_QUERY_PARAMETERS),
                endpoints: buildRealmEndpoints(this.options.baseURL, entity.name),
                features: resolveRealmFeatures(entity, this.options.features),
            },
        };
    }

    @DGet('/:id/.well-known/openid-configuration', [])
    async getOpenIdConfiguration(
        @DPath('id') id: string,
    ): Promise<OpenIDProviderMetadata> {
        const entity = await this.service.getOne(id);

        const { baseURL } = this.options;
        const { mtlsBaseURL, clientCertificatesEnabled = false } = this.options;
        const endpoints = buildRealmEndpoints(baseURL, entity.name);

        return {
            issuer: endpoints.issuer,

            authorization_endpoint: resolveURL(baseURL, 'authorize'),

            end_session_endpoint: resolveURL(baseURL, 'logout'),

            // OIDC Back-Channel Logout 1.0: every session end pushes a
            // logout token carrying `sid` to the clients that registered a
            // back-channel logout URI (plan 064).
            backchannel_logout_supported: true,
            backchannel_logout_session_supported: true,

            jwks_uri: endpoints.jwks,

            // OAuth 2.1 posture: the authorization endpoint issues codes
            // only — implicit/hybrid response types were dropped (plan 042).
            response_types_supported: [
                OAuth2AuthorizationResponseType.CODE,
            ],

            // `none` (silent authentication) is handled by the hosted SSR
            // authorize page (the kit `Authorize.vue`): it either completes a
            // built_in client's auto-consent silently or redirects the OIDC
            // error (login_required / consent_required / interaction_required)
            // to a verified redirect_uri — zero UI. The server GET cannot do
            // this server-side (auth is header-only; a top-level navigation
            // carries no bearer), so the SSR page owns it (plan 042 item 10).
            prompt_values_supported: [
                OAuth2AuthorizationPrompt.NONE,
                OAuth2AuthorizationPrompt.LOGIN,
                OAuth2AuthorizationPrompt.CONSENT,
                OAuth2AuthorizationPrompt.SELECT_ACCOUNT,
            ],

            // two coarse levels only (urn-style — OIDC reserves the bare
            // "0"); `urn:authup:mfa` in `acr_values` acts as a step-up
            // trigger (plan 050).
            acr_values_supported: [
                OAuth2AuthenticationContextClass.PASSWORD,
                OAuth2AuthenticationContextClass.MFA,
            ],

            // What the hosted pages are authored in, so an RP knows which
            // `ui_locales` are worth sending. A tag outside this list is not
            // refused, it simply renders in the fallback catalog.
            ui_locales_supported: [...LOCALE_CODES],

            // authup's own, next to it: not an OIDC key, and the only way an
            // RP discovers that `ui_color_mode` is accepted here. A value
            // outside the list is ignored rather than refused, the rule the
            // prompt values follow.
            ui_color_modes_supported: Object.values(OAuth2UIColorMode),

            subject_types_supported: [
                'public',
            ],

            // what the key store can sign with; the realm's own keys are in its JWKS
            id_token_signing_alg_values_supported: [
                JWTAlgorithm.RS256,
                JWTAlgorithm.RS384,
                JWTAlgorithm.RS512,
                JWTAlgorithm.ES256,
                JWTAlgorithm.ES384,
            ],

            scopes_supported: Object.values(ScopeName),
            claims_supported: [...OPENID_CLAIMS_SUPPORTED],
            claims_parameter_supported: false,
            request_parameter_supported: false,
            // absent means true (OpenID Connect Discovery 3)
            request_uri_parameter_supported: false,

            token_endpoint: resolveURL(baseURL, 'token'),

            // RFC 8628 §4: the device grant is advertised next to its
            // endpoint. RFC 8414 §2 reads an absent grant_types_supported as
            // `authorization_code, implicit`, wrong on both counts here.
            device_authorization_endpoint: resolveURL(baseURL, 'device_authorization'),
            grant_types_supported: Object.values(OAuth2TokenGrant),
            code_challenge_methods_supported: Object.values(OAuth2AuthorizationCodeChallengeMethod),

            token_endpoint_auth_methods_supported: [
                'none',
                'client_secret_basic',
                'client_secret_post',
                ...(clientCertificatesEnabled ? ['tls_client_auth'] : []),
            ],

            ...(clientCertificatesEnabled ? { tls_client_certificate_bound_access_tokens: true } : {}),

            ...(mtlsBaseURL ? {
                mtls_endpoint_aliases: {
                    token_endpoint: resolveURL(mtlsBaseURL, 'token'),
                    device_authorization_endpoint: resolveURL(mtlsBaseURL, 'device_authorization'),
                    introspection_endpoint: resolveURL(mtlsBaseURL, 'token/introspect'),
                    revocation_endpoint: resolveURL(mtlsBaseURL, 'token/revoke'),
                    userinfo_endpoint: resolveURL(mtlsBaseURL, 'userinfo'),
                },
            } : {}),

            introspection_endpoint: resolveURL(baseURL, 'token/introspect'),

            revocation_endpoint: resolveURL(baseURL, 'token/revoke'),

            // -----------------------------------------------------------

            service_documentation: 'https://authup.org/',

            userinfo_endpoint: resolveURL(baseURL, 'userinfo'),
        };
    }

    @DGet('/:id/jwks', [])
    async getCerts(@DPath('id') id: string): Promise<{ keys: OAuth2JsonWebKey[] }> {
        const entity = await this.service.getOne(id);

        return getJwksRouteHandler(this.keyRepository, entity.id);
    }

    @DGet('/:id/jwks/:keyId', [])
    async getCert(
        @DPath('id') id: string,
        @DPath('keyId') keyId: string,
    ): Promise<OAuth2JsonWebKey> {
        const entity = await this.service.getOne(id);

        return getJwkRouteHandler(this.keyRepository, keyId, entity.id);
    }

    @DPost('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async edit(
        @DPath('id') id: string,
        @DBody() data: RealmUpdatePayload,
        @DContext() event: IAppEvent,
    ) : Promise<EntityRecordResponse<Realm>> {
        const actor = buildActorContext(event);
        const entity = await this.service.update(
            id,
            data,
            actor,
        );

        return { data: entity, meta: {} };
    }

    @DPut('/:id', [ForceLoggedInMiddleware])
    @DStatus(201)
    @DReturns<EntityRecordResponse<Realm>>(202)
    async put(
        @DPath('id') id: string,
        @DBody() data: RealmSavePayload,
        @DContext() event: IAppEvent,
    ) : Promise<EntityRecordResponse<Realm>> {
        const actor = buildActorContext(event);
        const {
            entity,
            created,
        } = await this.service.save(
            id || undefined,
            data,
            actor,
        );

        event.response.status = created ? 201 : 202;

        return { data: entity, meta: {} };
    }

    @DDelete('/:id', [ForceLoggedInMiddleware])
    @DStatus(202)
    async drop(
        @DPath('id') id: string,
        @DContext() event: IAppEvent,
    ) : Promise<EntityRecordResponse<Realm>> {
        const actor = buildActorContext(event);
        const entity = await this.service.delete(id, actor);

        return { data: entity, meta: {} };
    }
}
