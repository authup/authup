/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { TypedToken } from 'eldin';
import type {
    IConsentRepository,
    IConsoleLoginStore,
    IKeyRepository,
    IKeyStore,
    IOAuth2AuthorizationCodeIssuer,
    IOAuth2AuthorizationCodeRepository,
    IOAuth2AuthorizationCodeRequestVerifier,
    IOAuth2AuthorizationCodeVerifier,
    IOAuth2AuthorizationStateManager,
    IOAuth2AuthorizeStateRepository,
    IOAuth2ClientRepository,
    IOAuth2DeviceCodeRepository,
    IOAuth2FederatedLoginStore,
    IOAuth2OpenIDClaimsResolver,
    IOAuth2OpenIDTokenIssuer,
    IOAuth2ScopeRepository,
    IOAuth2TokenClaimsResolver,
    IOAuth2TokenIssuer,
    IOAuth2TokenRepository,
    IOAuth2TokenRevoker,
    IOAuth2TokenSigner,
    IOAuth2TokenVerifier,
    IRealmCipher,
    ISessionTokenRepository,
} from '../../../core/index.ts';

export const OAuth2InjectionToken = {
    ClientRepository: new TypedToken<IOAuth2ClientRepository>('ClientRepository'),
    ScopeRepository: new TypedToken<IOAuth2ScopeRepository>('ScopeRepository'),

    AuthorizationCodeIssuer: new TypedToken<IOAuth2AuthorizationCodeIssuer>('AuthorizationCodeIssuer'),
    AuthorizationCodeRepository: new TypedToken<IOAuth2AuthorizationCodeRepository>('AuthorizationCodeRepository'),
    AuthorizationCodeVerifier: new TypedToken<IOAuth2AuthorizationCodeVerifier>('AuthorizationCodeVerifier'),
    AuthorizationStateManager: new TypedToken<IOAuth2AuthorizationStateManager>('AuthorizationStateManager'),
    AuthorizationCodeRequestVerifier: new TypedToken<IOAuth2AuthorizationCodeRequestVerifier>('AuthorizationCodeRequestVerifier'),

    AuthorizationStateRepository: new TypedToken<IOAuth2AuthorizeStateRepository>('AuthorizationStateRepository'),

    ConsoleLoginStore: new TypedToken<IConsoleLoginStore>('ConsoleLoginStore'),
    DeviceCodeRepository: new TypedToken<IOAuth2DeviceCodeRepository>('DeviceCodeRepository'),
    FederatedLoginStore: new TypedToken<IOAuth2FederatedLoginStore>('FederatedLoginStore'),

    /**
     * One adapter instance serving both key ports: the material-resolving
     * store (signer / verifier / realm cipher) and the entity CRUD surface
     * (key management API).
     */
    KeyStore: new TypedToken<IKeyStore & IKeyRepository>('KeyStore'),

    /**
     * One realm cipher over the key store, shared by every consumer of the
     * encrypted-at-rest mode (MFA seeds, client secrets): its per-key cipher
     * cache is only useful when there is one of it.
     */
    RealmCipher: new TypedToken<IRealmCipher>('RealmCipher'),

    AccessTokenIssuer: new TypedToken<IOAuth2TokenIssuer>('AccessTokenIssuer'),
    CapabilityTokenIssuer: new TypedToken<IOAuth2TokenIssuer>('CapabilityTokenIssuer'),
    MfaTokenIssuer: new TypedToken<IOAuth2TokenIssuer>('MfaTokenIssuer'),
    OpenIDClaimsResolver: new TypedToken<IOAuth2OpenIDClaimsResolver>('OpenIDClaimsResolver'),
    TokenClaimsResolver: new TypedToken<IOAuth2TokenClaimsResolver>('TokenClaimsResolver'),
    OpenIDTokenIssuer: new TypedToken<IOAuth2OpenIDTokenIssuer>('OpenIDTokenIssuer'),
    RefreshTokenIssuer: new TypedToken<IOAuth2TokenIssuer>('RefreshTokenIssuer'),

    TokenRepository: new TypedToken<IOAuth2TokenRepository>('TokenRepository'),
    SessionTokenRepository: new TypedToken<ISessionTokenRepository>('SessionTokenRepository'),
    ConsentRepository: new TypedToken<IConsentRepository>('OAuth2ConsentRepository'),
    TokenRevoker: new TypedToken<IOAuth2TokenRevoker>('TokenRevoker'),
    TokenSigner: new TypedToken<IOAuth2TokenSigner>('TokenSigner'),
    TokenVerifier: new TypedToken<IOAuth2TokenVerifier>('TokenVerifier'),
} as const;
