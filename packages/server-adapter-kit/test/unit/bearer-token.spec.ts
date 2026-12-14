/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BearerTokenMalformedError, ErrorCode } from '@authup/errors';
import { describe, expect, it } from 'vitest';
import { extractBearerToken } from '../../src/index.ts';

describe('extractBearerToken', () => {
    it('should return the token for a well-formed Bearer header', () => {
        const token = extractBearerToken('Bearer abc.def.ghi');

        expect(token).toBe('abc.def.ghi');
    });

    it('should return undefined when the header is missing', () => {
        expect(extractBearerToken(undefined)).toBeUndefined();
    });

    it('should return undefined when the header is not a string', () => {
        expect(extractBearerToken(null as unknown as string)).toBeUndefined();
    });

    it('should throw when the header has no space separator', () => {
        let caught: unknown;

        try {
            extractBearerToken('BearerNoSpace');
        } catch (e) {
            caught = e;
        }

        expect(caught).toBeInstanceOf(BearerTokenMalformedError);
        expect((caught as BearerTokenMalformedError).code).toBe(
            ErrorCode.HTTP_BEARER_TOKEN_MALFORMED,
        );
    });

    it('should throw when the scheme is not Bearer', () => {
        let caught: unknown;

        try {
            extractBearerToken('Basic dXNlcjpwYXNz');
        } catch (e) {
            caught = e;
        }

        expect(caught).toBeInstanceOf(BearerTokenMalformedError);
    });

    it('should throw when the token value is empty', () => {
        let caught: unknown;

        try {
            extractBearerToken('Bearer ');
        } catch (e) {
            caught = e;
        }

        expect(caught).toBeInstanceOf(BearerTokenMalformedError);
    });

    it('should accept the Bearer scheme case-insensitively', () => {
        expect(extractBearerToken('bearer abc.def.ghi')).toBe('abc.def.ghi');
        expect(extractBearerToken('BEARER abc.def.ghi')).toBe('abc.def.ghi');
        expect(extractBearerToken('BeArEr abc.def.ghi')).toBe('abc.def.ghi');
    });

    it('should accept more than one space after the scheme', () => {
        expect(extractBearerToken('Bearer   abc.def.ghi')).toBe('abc.def.ghi');
    });

    it('should accept every character of a b64token', () => {
        expect(extractBearerToken('Bearer aZ09-._~+/==')).toBe('aZ09-._~+/==');
    });

    it.each([
        ['a value of two tokens', 'Bearer a b'],
        ['a repeated header line', 'Bearer x, Bearer x'],
        ['a trailing space', 'Bearer abc '],
        ['only spaces', 'Bearer   '],
        ['a character outside the b64token', 'Bearer abc"def'],
        ['padding in the middle', 'Bearer ab=cd'],
        ['a tab as separator', 'Bearer\tabc'],
    ])('should throw for %s', (_name, header) => {
        expect(() => extractBearerToken(header)).toThrow(BearerTokenMalformedError);
    });
});
