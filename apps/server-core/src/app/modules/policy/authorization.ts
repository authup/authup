/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RemotePolicyAuthorization } from '@authup/access';
import type { PolicyEndpointConfig, PolicyEndpointOAuth2AuthConfig } from '@authup/server-config';
import { OAuth2Client } from '@hapic/oauth2';

/**
 * How long before its expiry a minted token is replaced, at most half its
 * lifetime: a request must not set out with a token that expires on the way.
 */
const RENEW_AHEAD = 30_000;

type MintedToken = {
    value: string,
    expires: number,
};

export type PolicyEndpointAuthorizationOptions = {
    now?: () => number,
};

/**
 * The `Authorization` header of the requests to each policy endpoint: a fixed
 * bearer token, or one an OAuth2 grant mints at the endpoint's token url,
 * reused until shortly before it expires and minted again after the endpoint
 * rejected it. Concurrent requests share one grant.
 */
export function createPolicyEndpointAuthorization(
    endpoints: Record<string, PolicyEndpointConfig>,
    options: PolicyEndpointAuthorizationOptions = {},
) : RemotePolicyAuthorization {
    const now = () => (options.now ? options.now() : Date.now());
    const tokens = new Map<string, MintedToken>();
    const pending = new Map<string, Promise<string>>();

    const mint = async (endpoint: PolicyEndpointConfig, auth: PolicyEndpointOAuth2AuthConfig) : Promise<MintedToken> => {
        const client = new OAuth2Client({
            options: {
                tokenEndpoint: auth.tokenUrl,
                clientId: auth.clientId,
                clientSecret: auth.clientSecret,
                scope: auth.scope,
            },
        });

        const requestOptions = {
            clientCredentialsAsHeader: !!auth.clientSecret,
            timeout: endpoint.timeout,
        };

        const issuedAt = now();
        const response = auth.grantType === 'password' ?
            await client.token.createWithPassword({
                username: auth.username as string,
                password: auth.password as string,
            }, requestOptions) :
            await client.token.createWithClientCredentials({}, requestOptions);

        if (typeof response.access_token !== 'string' || response.access_token.length === 0) {
            throw new Error(`The token endpoint ${auth.tokenUrl} answered without an access token.`);
        }

        let expires = Infinity;

        if (typeof response.expires_in === 'number') {
            const lifetime = response.expires_in * 1000;

            expires = issuedAt + lifetime - Math.min(RENEW_AHEAD, lifetime / 2);
        }

        return { value: `Bearer ${response.access_token}`, expires };
    };

    return {
        async get(name) {
            const endpoint = Object.hasOwn(endpoints, name) ? endpoints[name] : undefined;
            const auth = endpoint?.auth;

            if (!endpoint || !auth) {
                return undefined;
            }

            if (auth.type === 'bearer') {
                return `Bearer ${auth.token}`;
            }

            const token = tokens.get(name);

            if (token && token.expires > now()) {
                return token.value;
            }

            let promise = pending.get(name);

            if (!promise) {
                promise = mint(endpoint, auth)
                    .then((minted) => {
                        tokens.set(name, minted);

                        return minted.value;
                    })
                    .finally(() => pending.delete(name));

                pending.set(name, promise);
            }

            return promise;
        },
        invalidate(name) {
            tokens.delete(name);
        },
    };
}
