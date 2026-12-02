/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { base64URLEncode } from '@authup/kit';
import { describe, expect, it } from 'vitest';
import { getOAuth2TokenGrantExpiresIn } from '../../../src/index.ts';

function buildJWT(payload: Record<string, unknown>) : string {
    return [
        base64URLEncode(JSON.stringify({ alg: 'none' })),
        base64URLEncode(JSON.stringify(payload)),
        'signature',
    ].join('.');
}

describe('getOAuth2TokenGrantExpiresIn', () => {
    const now = 1_000_000_000;

    it('prefers expires_in', () => {
        expect(getOAuth2TokenGrantExpiresIn({
            access_token: buildJWT({ exp: 1_000_000 + 600 }),
            expires_in: 60,
        }, now)).toEqual(60);
    });

    it('falls back to the access token exp claim', () => {
        expect(getOAuth2TokenGrantExpiresIn({ access_token: buildJWT({ exp: 1_000_000 + 600 }) }, now)).toEqual(600);
    });

    it('is undefined for an opaque token', () => {
        expect(getOAuth2TokenGrantExpiresIn({ access_token: 'opaque' }, now)).toBeUndefined();
    });

    it('is undefined for a JWT without a numeric exp', () => {
        expect(getOAuth2TokenGrantExpiresIn({ access_token: buildJWT({ exp: '600' }) }, now)).toBeUndefined();
        expect(getOAuth2TokenGrantExpiresIn({ access_token: 'a.!!!.c' }, now)).toBeUndefined();
    });
});
