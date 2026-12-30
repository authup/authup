/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { ErrorCode, codeFromHttpStatus, httpStatusFromCode } from '../../src/index.ts';

describe('src/status', () => {
    it('should serve an upstream failure as a bad gateway', () => {
        expect(httpStatusFromCode(ErrorCode.UPSTREAM_ERROR)).toEqual(502);
    });

    it('should serve an upstream timeout as a gateway timeout', () => {
        expect(httpStatusFromCode(ErrorCode.UPSTREAM_TIMEOUT)).toEqual(504);
    });

    it('should fall back to bad request for an unknown code', () => {
        expect(httpStatusFromCode('something_unmapped')).toEqual(400);
    });

    it.each([
        'toString',
        'constructor',
        '__proto__',
        'hasOwnProperty',
    ])('should fall back for %s, a member every object inherits', (code) => {
        expect(httpStatusFromCode(code)).toEqual(400);
        expect(httpStatusFromCode(code, 500)).toEqual(500);
    });

    // A bearer the server cannot accept is 401 (RFC 6750 3.1), not the
    // unlisted-code 400 fallback these three used to take. That left a dead
    // bearer answering 400 while a MISSING one answered 401, so no client
    // could tell "your credential died" from "your request was malformed".
    it.each([
        ErrorCode.JWT_EXPIRED,
        ErrorCode.JWT_INACTIVE,
        ErrorCode.JWT_INVALID,
        ErrorCode.IDENTITY_UNAUTHORIZED,
    ])('should serve %s as unauthorized', (code) => {
        expect(httpStatusFromCode(code)).toEqual(401);
    });

    it('should round-trip an unsupported media type as 415', () => {
        expect(codeFromHttpStatus(415)).toEqual(ErrorCode.UNSUPPORTED_MEDIA_TYPE);
        expect(httpStatusFromCode(ErrorCode.UNSUPPORTED_MEDIA_TYPE)).toEqual(415);
    });

    it('should serve a throttled device verification as too many requests', () => {
        expect(httpStatusFromCode(ErrorCode.OAUTH_DEVICE_VERIFICATION_THROTTLED)).toEqual(429);
    });

    it.each([
        ErrorCode.OAUTH_AUTHORIZATION_PENDING,
        ErrorCode.OAUTH_SLOW_DOWN,
        ErrorCode.OAUTH_DEVICE_CODE_EXPIRED,
    ])('should serve %s as bad request, never as the 401 expired bearer', (code) => {
        expect(httpStatusFromCode(code)).toEqual(400);
    });
});

