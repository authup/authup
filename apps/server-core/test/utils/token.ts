/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { Client } from '@authup/core-http-kit';
import { OAuth2TokenKind } from '@authup/specs';
import { OAuth2InjectionToken } from '../../src/app/modules/oauth2/constants.ts';
import type { TestHTTPApplication } from '../app/index.ts';

/**
 * A client bearing `accessToken` re-signed with `scope`, which by default
 * withholds `global`, so it is answered as a scope-restricted bearer: its
 * identity, holding no grant. `payload` names the subject, `token` is the
 * re-signed access token itself.
 */
export async function restrictTokenScope(suite: TestHTTPApplication, accessToken: string, scope = 'openid') {
    const payload = await suite.client.token.introspect(
        { token: accessToken },
        { authorizationHeaderInherit: true },
    );

    const signer = suite.container.resolve(OAuth2InjectionToken.TokenSigner);
    const token = await signer.sign({
        jti: randomUUID(),
        sub: payload.sub,
        sub_kind: payload.sub_kind,
        realm_id: payload.realm_id,
        client_id: payload.client_id,
        session_id: payload.session_id,
        iat: payload.iat,
        exp: payload.exp,
        scope,
        kind: OAuth2TokenKind.ACCESS,
    });

    const client = new Client({ baseURL: suite.baseURL });

    client.setAuthorizationHeader({ type: 'Bearer', token });

    return {
        client,
        payload,
        token,
    };
}

/**
 * {@link restrictTokenScope} over a fresh access token of the admin.
 */
export async function createScopeRestrictedClient(suite: TestHTTPApplication, scope = 'openid') {
    const grant = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });

    return restrictTokenScope(suite, grant.access_token, scope);
}
