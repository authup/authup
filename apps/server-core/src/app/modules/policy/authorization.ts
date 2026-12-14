/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RemotePolicy, RemotePolicyAuthorization } from '@authup/access';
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

export type RemotePolicyAuthorizationOptions = {
    /**
     * The plaintext of a secret the policy stores (`token`,
     * `clientSecret`). Default: the stored value as is.
     */
    reveal?: (value: string, policy: RemotePolicy) => Promise<string> | string,
    now?: () => number,
};

/**
 * The `Authorization` header of the requests a remote policy sends: its
 * `token` as a bearer token, or one a client credentials grant mints at its
 * `tokenUrl`, reused until shortly before it expires and minted again after
 * the endpoint rejected it. Policies naming the same token url and client
 * share one token, and concurrent requests one grant.
 */
export function createRemotePolicyAuthorization(
    options: RemotePolicyAuthorizationOptions = {},
) : RemotePolicyAuthorization {
    const now = () => (options.now ? options.now() : Date.now());
    const reveal = async (value: string, policy: RemotePolicy) => (options.reveal ? options.reveal(value, policy) : value);
    const tokens = new Map<string, MintedToken>();
    const pending = new Map<string, Promise<string>>();

    const buildKey = (policy: RemotePolicy) => JSON.stringify([
        policy.tokenUrl,
        policy.clientId,
        policy.clientSecret ?? null,
        policy.scope ?? null,
    ]);

    const mint = async (policy: RemotePolicy & { tokenUrl: string }) : Promise<MintedToken> => {
        const clientSecret = policy.clientSecret ? await reveal(policy.clientSecret, policy) : undefined;
        const client = new OAuth2Client({
            options: {
                tokenEndpoint: policy.tokenUrl,
                clientId: policy.clientId ?? undefined,
                clientSecret,
                scope: policy.scope ?? undefined,
            },
        });

        const issuedAt = now();
        const response = await client.token.createWithClientCredentials({}, {
            clientCredentialsAsHeader: !!clientSecret,
            ...(policy.timeout ? { timeout: policy.timeout } : {}),
        });

        if (typeof response.access_token !== 'string' || response.access_token.length === 0) {
            throw new Error(`The token endpoint ${policy.tokenUrl} answered without an access token.`);
        }

        let expires = Infinity;

        if (typeof response.expires_in === 'number') {
            const lifetime = response.expires_in * 1000;

            expires = issuedAt + lifetime - Math.min(RENEW_AHEAD, lifetime / 2);
        }

        return { value: `Bearer ${response.access_token}`, expires };
    };

    return {
        async get(policy) {
            if (policy.token) {
                return `Bearer ${await reveal(policy.token, policy)}`;
            }

            if (!policy.tokenUrl) {
                return undefined;
            }

            const key = buildKey(policy);
            const token = tokens.get(key);

            if (token && token.expires > now()) {
                return token.value;
            }

            let promise = pending.get(key);

            if (!promise) {
                promise = mint(policy as RemotePolicy & { tokenUrl: string })
                    .then((minted) => {
                        tokens.set(key, minted);

                        return minted.value;
                    })
                    .finally(() => pending.delete(key));

                pending.set(key, promise);
            }

            return promise;
        },
        invalidate(policy) {
            if (policy.tokenUrl) {
                tokens.delete(buildKey(policy));
            }
        },
    };
}
