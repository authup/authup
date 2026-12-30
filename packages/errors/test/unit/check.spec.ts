/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Issue } from '@ebec/core';
import { BaseError, isBaseError, markInstanceof } from '@ebec/core';
import { describe, expect, it } from 'vitest';
import {
    AuthHeaderError,
    BadRequestError,
    DeviceVerificationThrottledError,
    ErrorCode,
    INSTANCEOF_PROPERTY,
    InternalError,
    MfaThrottledError,
    UnauthorizedError,
    UpstreamError,
    UpstreamTimeoutError,
    ValidationError,
    isAuthHeaderError,
    isAuthupError,
    isBadRequestError,
    isDeviceVerificationThrottledError,
    isMfaThrottledError,
    isUnauthorizedError,
    isUpstreamError,
    isUpstreamTimeoutError,
    isValidationError,
    serializeError,
} from '../../src/index.ts';

const roundtrip = (input: unknown) => JSON.parse(JSON.stringify(input));

describe('AuthupError.toJSON', () => {
    it('emits the serialized marker chain', () => {
        const output = new BadRequestError().toJSON();

        expect(output[INSTANCEOF_PROPERTY]).toEqual([
            '@ebec/core/BaseError',
            '@authup/errors/AuthupError',
            '@authup/errors/BadRequestError',
        ]);
    });

    it('keeps code and data alongside the chain, omitting issues when empty', () => {
        // AuthupError now inherits toJSON's issues handling from BaseError,
        // which omits the key entirely when there are no issues rather than
        // emitting an empty array.
        const error = new BadRequestError({ data: { foo: 'bar' } });
        const output = error.toJSON();

        expect(output.code).toEqual(ErrorCode.BAD_REQUEST);
        expect(output.issues).toBeUndefined();
        expect(output).toMatchObject({ foo: 'bar' });
    });

    it('does not let a data key displace the genuine chain', () => {
        const error = new BadRequestError({ data: { [INSTANCEOF_PROPERTY]: ['@authup/errors/InternalError'] } });

        expect(error.toJSON()[INSTANCEOF_PROPERTY]).toEqual([
            '@ebec/core/BaseError',
            '@authup/errors/AuthupError',
            '@authup/errors/BadRequestError',
        ]);
    });
});

describe('duck-type guards (in-process)', () => {
    it('matches instances and subclass instances', () => {
        const error = new AuthHeaderError('unsupported');

        expect(isAuthHeaderError(error)).toBe(true);
        expect(isUnauthorizedError(error)).toBe(true);
        expect(isAuthupError(error)).toBe(true);
        expect(isBadRequestError(error)).toBe(false);
    });
});

describe('duck-type guards (JSON-rehydrated)', () => {
    it('matches a rehydrated error by its own marker', () => {
        const rehydrated = roundtrip(new BadRequestError());

        expect(isBadRequestError(rehydrated)).toBe(true);
        expect(isAuthupError(rehydrated)).toBe(true);
    });

    it('keeps the inheritance match for rehydrated subclass errors', () => {
        // AuthHeaderError extends UnauthorizedError with a different code —
        // pre-chain-serialization, the slow path missed the ancestor match.
        const rehydrated = roundtrip(new AuthHeaderError('unsupported'));

        expect(rehydrated.code).toEqual(ErrorCode.HTTP_HEADER_AUTH_TYPE_UNSUPPORTED);
        expect(isAuthHeaderError(rehydrated)).toBe(true);
        expect(isUnauthorizedError(rehydrated)).toBe(true);
        expect(isAuthupError(rehydrated)).toBe(true);
        expect(isBadRequestError(rehydrated)).toBe(false);
        expect(isValidationError(rehydrated)).toBe(false);
    });

    it('keeps the code-level match for sibling classes sharing a code', () => {
        // BadRequestError and ValidationError share ErrorCode.BAD_REQUEST, so
        // their guards accept either sibling through the code slow path —
        // in-process and rehydrated alike (pre-existing, unchanged by the
        // chain fast path, which only ever adds matches).
        const rehydrated = roundtrip(new ValidationError());

        expect(isValidationError(rehydrated)).toBe(true);
        expect(isBadRequestError(rehydrated)).toBe(true);
        expect(isBadRequestError(new ValidationError())).toBe(true);
    });

    it('survives a second serialization round-trip', () => {
        const rehydrated = roundtrip(roundtrip(new AuthHeaderError('unsupported')));

        expect(isUnauthorizedError(rehydrated)).toBe(true);
        expect(isAuthHeaderError(rehydrated)).toBe(true);
    });

    it('rejects chain-less legacy payloads — no reliable way to recognise them any more', () => {
        // Before @ebec/core made isBaseError chain-only, a chain-less
        // payload shape-compatible with AuthupError (BaseError + an
        // issues array) fell back to a leaf-code match. That fallback
        // could never fire once isBaseError started requiring a chain —
        // and now that every BaseError carries an issues array, the
        // shape it checked for would no longer distinguish an AuthupError
        // from any other ebec-derived error anyway. Chain-less input is
        // now uniformly rejected (see check.ts's isAuthupError comment).
        const legacy = {
            name: 'BadRequestError',
            message: 'foo',
            code: ErrorCode.BAD_REQUEST,
            issues: [],
        };

        expect(isBadRequestError(legacy)).toBe(false);
        expect(isAuthupError(legacy)).toBe(false);

        const legacySubclass = {
            name: 'AuthHeaderError',
            message: 'foo',
            code: ErrorCode.HTTP_HEADER_AUTH_TYPE_UNSUPPORTED,
            issues: [],
        };

        expect(isAuthHeaderError(legacySubclass)).toBe(false);
        expect(isUnauthorizedError(legacySubclass)).toBe(false);
    });

    it('rejects a foreign BaseError that merely carries issues', () => {
        // A library error built on @ebec/core (rapiq 2.2's ParseError is the
        // live case) has the BaseError shape AND an `issues` array, which is
        // exactly what the chain-less slow path accepts. Its chain is present
        // and does not name AuthupError, so the marker check is authoritative
        // and the shape heuristic must not run.
        const FOREIGN_MARKER = Symbol.for('@foreign/ForeignError');
        class ForeignError extends BaseError {
            readonly issues: readonly Issue[] = [];

            constructor() {
                super({ message: 'foo', code: 'inputRejected' });
                markInstanceof(this, FOREIGN_MARKER);
            }
        }

        const foreign = new ForeignError();

        expect(isBaseError(foreign)).toBe(true);
        expect(isAuthupError(foreign)).toBe(false);
        expect(isAuthupError(roundtrip(foreign))).toBe(false);
    });
});

describe('sibling error classes', () => {
    const errors = [
        new UpstreamError(),
        new UpstreamTimeoutError(),
        new DeviceVerificationThrottledError({ retryAfter: 42 }),
        new MfaThrottledError(),
        new InternalError(),
    ];

    it.each([
        ['upstream_error', isUpstreamError],
        ['upstream_timeout', isUpstreamTimeoutError],
        ['device_verification_throttled', isDeviceVerificationThrottledError],
        ['mfa_attempt_throttled', isMfaThrottledError],
    ])('matches %s alone, in process and after a JSON round-trip', (code, guard) => {
        expect(errors.filter((error) => guard(error)).map((error) => error.code)).toEqual([code]);
        expect(errors.map((error) => roundtrip(error)).filter((error) => guard(error)).map((error) => error.code)).toEqual([code]);
        expect(guard(new Error('foo'))).toBe(false);
    });

    it('carries the retry delay of a throttled verification through the round-trip', () => {
        expect(roundtrip(new DeviceVerificationThrottledError({ retryAfter: 42 }))).toMatchObject({ retryAfter: 42 });
    });

    it.each([UpstreamError, UpstreamTimeoutError])('keeps the cause of a %o', (ErrorClass) => {
        const cause = new Error('refused');

        expect(new ErrorClass({ cause }).cause).toBe(cause);
    });
});

describe('serializeError', () => {
    it('embeds the serialized chain for AuthupError instances', () => {
        const output = serializeError(new UnauthorizedError());

        expect(output[INSTANCEOF_PROPERTY]).toEqual([
            '@ebec/core/BaseError',
            '@authup/errors/AuthupError',
            '@authup/errors/UnauthorizedError',
        ]);
        expect(output.code).toEqual(ErrorCode.IDENTITY_UNAUTHORIZED);
    });
});
