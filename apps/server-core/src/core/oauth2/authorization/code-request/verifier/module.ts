/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2AuthorizationCodeRequest } from '@authup/core-kit';
import { isClientPublic } from '@authup/core-kit';
import { isSafeRedirectURLScheme, isSimpleURLMatch, isUUID } from '@authup/kit';
import {
    OAuth2AuthorizationCodeChallengeMethod,
    OAuth2ClientError,
    OAuth2GrantError,
    OAuth2RequestError,
    OAuth2TokenGrant,
    unwrapOAuth2Scope,
} from '@authup/specs';
import type { IOAuth2ClientRepository } from '../../../client/index.ts';
import { assertClientGrantAllowed } from '../../../client/index.ts';
import type { IOAuth2ScopeRepository } from '../../../scope/index.ts';
import { resolveGrantedScope } from '../../../scope/index.ts';
import type {
    IOAuth2AuthorizationCodeRequestVerifier,
    OAuth2AuthorizationCodeRequestVerificationResult,
    OAuth2AuthorizationCodeRequestVerifierContext,
} from './types.ts';

export class OAuth2AuthorizationCodeRequestVerifier implements IOAuth2AuthorizationCodeRequestVerifier {
    protected clientRepository: IOAuth2ClientRepository;

    protected scopeRepository: IOAuth2ScopeRepository;

    constructor(ctx: OAuth2AuthorizationCodeRequestVerifierContext) {
        this.clientRepository = ctx.clientRepository;
        this.scopeRepository = ctx.scopeRepository;
    }

    /**
     * Verify validated authorization code request.
     * @param data
     */
    async verify(
        data: OAuth2AuthorizationCodeRequest,
    ) : Promise<OAuth2AuthorizationCodeRequestVerificationResult> {
        if (!data.client_id) {
            throw OAuth2ClientError.invalid();
        }

        // A name-identified client needs a realm hint to resolve deterministically
        // — client names are only unique per realm (every realm carries the
        // same-named system clients, and a wildcard-provisioned client exists in
        // every realm), so a bare name would bind to an arbitrary realm's client
        // (and, post realm-gate, produce a confusing mismatch against a random
        // realm). Require the hint.
        if (!isUUID(data.client_id) && !data.realm_id) {
            throw OAuth2RequestError.malformed('A realm is required to resolve a client by name.');
        }

        const client = await this.clientRepository.findOneByIdOrName(data.client_id, { realmKey: data.realm_id });

        if (!client) {
            throw OAuth2ClientError.invalid();
        }

        if (!client.active) {
            throw OAuth2ClientError.inactive();
        }

        // A non-null grant_types allowlist must cover the code flow — an RP
        // misconfiguration fails at the front door, not at code redemption.
        assertClientGrantAllowed(client, OAuth2TokenGrant.AUTHORIZATION_CODE);

        // OAuth 2.1 posture: a client with no registered redirect_uri pattern
        // can never be matched — reject outright instead of trusting whatever
        // redirect_uri the request carries (the server would otherwise issue a
        // code to an attacker-supplied URI).
        if (!client.redirectUri) {
            throw OAuth2GrantError.redirectUriMismatch();
        }

        // Public clients MUST use PKCE (RFC 7636 §4.4.1, OAuth 2.1). Without
        // PKCE a public client's code flow has no second factor — anyone who
        // intercepts the redirect can redeem the code at /token. The code flow
        // is the only supported response type, so this holds unconditionally.
        if (isClientPublic(client) && !data.code_challenge) {
            throw OAuth2RequestError.malformed('PKCE code_challenge is required for public clients.');
        }

        // S256 only (OAuth 2.1, RFC 9700 §2.1.1). An absent method means `plain`
        // (RFC 7636 §4.3), which puts the verifier itself in the front channel.
        if (
            data.code_challenge &&
            data.code_challenge_method !== OAuth2AuthorizationCodeChallengeMethod.SHA_256
        ) {
            throw OAuth2RequestError.malformed('The code_challenge_method must be S256.');
        }

        // Public clients SHOULD include state to bind the redirect to the
        // initiating session and prevent CSRF (RFC 6749 §10.12). Confidential
        // clients are exempt because the /token exchange already authenticates
        // them via client_secret.
        if (isClientPublic(client) && !data.state) {
            throw OAuth2RequestError.malformed('state is required for public clients in the code flow.');
        }

        data.client_id = client.id;
        data.realm_id = client.realmId;

        const scopes = await this.scopeRepository.findByClientId(client.id);
        const scopeNames = scopes.map((scope) => scope.name);

        data.scope = resolveGrantedScope(scopeNames, data.scope);

        // A request naming `global` is granted as requested, so the granted
        // set can exceed the bound rows: the consent page must show those too.
        const unbound = unwrapOAuth2Scope(data.scope)
            .filter((name) => !scopeNames.includes(name));

        if (unbound.length > 0) {
            scopes.push(...await this.scopeRepository.findBuiltInByNames(unbound));
        }

        // Verified only when the request's redirect_uri matched a registered
        // pattern (pattern-less clients were rejected above). A request without
        // a redirect_uri (e.g. the GET page render) stays unverified so
        // consumers never auto-redirect without a match.
        //
        // Set from the match itself, never from mere presence: consumers make
        // redirect decisions on this flag, so it must not survive a refactor
        // that turns the throw below into a soft branch.
        let redirectUriVerified = false;

        if (data.redirect_uri) {
            // The matcher canonicalizes the value, which drops userinfo, while
            // the redirect is built from the raw string: `https://u:p@app/cb`
            // matched `https://app/**` and the credential blob then rode the
            // Location header. Refuse it, so the matched value is the
            // navigated value. An unparsable value falls through to the
            // matcher, which rejects it.
            let url : URL | undefined;

            try {
                url = new URL(data.redirect_uri);
            } catch {
                // handled by the matcher below
            }

            if (url && (url.username || url.password)) {
                throw OAuth2RequestError.malformed('The redirect_uri must not carry userinfo.');
            }

            // A non-http(s) target is matched verbatim and later navigated
            // client-side (the federated callback's interstitial), so a
            // script-capable scheme would run on the IdP origin.
            if (url && !isSafeRedirectURLScheme(data.redirect_uri)) {
                throw OAuth2RequestError.malformed('The redirect_uri scheme is not allowed.');
            }

            const redirectUris = client.redirectUri.split(',');

            // isSimpleURLMatch, never isSimpleMatch: the raw matcher treats `/`
            // as its only boundary, so a `*` in a registered pattern's host
            // absorbs a `?`, `#` or `\` and the pattern's remaining host
            // literal lands in the query of a foreign origin. The code would
            // then be issued to that origin.
            if (!isSimpleURLMatch(data.redirect_uri, redirectUris)) {
                throw OAuth2GrantError.redirectUriMismatch();
            }

            redirectUriVerified = true;
        }

        return {
            data,
            client,
            scopes,
            redirectUriVerified,
        };
    }
}
