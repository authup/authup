/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OpenIDTokenPayload } from '@authup/specs';

/**
 * The claims an id_token or the userinfo endpoint can carry, as advertised by discovery.
 */
export const OPENID_CLAIMS_SUPPORTED = [
    'sub',
    'iss',
    'aud',
    'exp',
    'iat',
    'auth_time',
    'nonce',
    'acr',
    'amr',
    'sid',
    'name',
    'given_name',
    'family_name',
    'nickname',
    'preferred_username',
    'locale',
    'color_mode',
    'updated_at',
    'email',
    'email_verified',
    'roles',
] as const satisfies (keyof OpenIDTokenPayload)[];
