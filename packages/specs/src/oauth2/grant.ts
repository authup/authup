/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { base64URLDecode, isObject } from '@authup/kit';
import type { OAuth2TokenGrantResponse } from './types.ts';

function readAccessTokenExpiry(token: string) : number | undefined {
    const parts = token.split('.');

    if (parts.length !== 3) {
        return undefined;
    }

    let payload : unknown;

    try {
        payload = JSON.parse(base64URLDecode(parts[1]));
    } catch {
        return undefined;
    }

    if (!isObject(payload) || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
        return undefined;
    }

    return payload.exp;
}

/**
 * Seconds until the grant's access token expires: `expires_in` when the
 * response carries it (RFC 6749 §5.1 only RECOMMENDS it), else the access
 * token's JWT `exp` claim, read without verification. Undefined when
 * neither is known.
 */
export function getOAuth2TokenGrantExpiresIn(
    response: Pick<OAuth2TokenGrantResponse, 'access_token' | 'expires_in'>,
    now: number = Date.now(),
) : number | undefined {
    if (typeof response.expires_in === 'number' && Number.isFinite(response.expires_in)) {
        return response.expires_in;
    }

    const exp = readAccessTokenExpiry(response.access_token);

    if (typeof exp === 'undefined') {
        return undefined;
    }

    return exp - Math.floor(now / 1000);
}
