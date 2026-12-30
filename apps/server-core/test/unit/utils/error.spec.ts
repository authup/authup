/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { ErrorCode, httpStatusFromCode, serializeError } from '@authup/errors';
import { NotFoundError } from '@ebec/http';
import type { Response as HapicResponse, RequestOptions } from 'hapic';
import { createClientError, isClientErrorDueTimeout } from 'hapic';
import {
    AdapterError,
    CodecError,
    ParseError,
    SchemaError,
} from '@rapiq/core';
import {
    EntityConflictError,
    EntityNotFoundError,
    EntityRelationError,
    EntityValidationError,
} from 'repoly';
import { QueryFailedError } from 'typeorm';
import { EntityRelationLookupError } from 'typeorm-extension';
import { describeError, sanitizeError } from '../../../src/utils/index.ts';

const UPSTREAM_URL = 'https://upstream.test/token';

const request: RequestOptions = { method: 'POST', url: UPSTREAM_URL };

/**
 * Mirrors what hapic's transport builds for a 4xx/5xx answer: the decoded
 * body is attached to the `Response` through a getter, so it is a
 * non-enumerable property a spread would not carry.
 */
function createUpstreamResponseError(body: unknown, status = 400) {
    const response = new Response(null, { status, statusText: 'Bad Request' }) as HapicResponse;

    Object.defineProperty(response, 'data', { get: () => body });

    return createClientError({ request, response });
}

/**
 * Mirrors a transport failure: undici throws `TypeError: fetch failed`
 * whose own `cause` is the syscall error naming the actual reason.
 */
function createUpstreamNetworkError() {
    const syscall = Object.assign(new Error('connect ECONNREFUSED 193.196.29.104:80'), {
        code: 'ECONNREFUSED',
        syscall: 'connect',
        address: '193.196.29.104',
        port: 80,
    });

    return createClientError({
        request,
        error: new TypeError('fetch failed', { cause: syscall }),
    });
}

/**
 * Mirrors a request that ran past its timeout: the transport rejects with
 * the reason of an AbortSignal.timeout(), a TimeoutError.
 */
function createUpstreamTimeoutError() {
    const error = createClientError({
        request,
        error: new DOMException('The operation was aborted due to timeout', 'TimeoutError'),
    });

    expect(isClientErrorDueTimeout(error)).toBe(true);

    return error;
}

describe('src/utils/error', () => {
    describe('sanitizeError', () => {
        it('should map an unbindable filter operand to a bad request', () => {
            const error = sanitizeError(AdapterError.keyValueInvalid('createdAt'));

            expect(error.code).toEqual(ErrorCode.BAD_REQUEST);
        });

        it('should map a value the column type cannot parse to a bad request', () => {
            const error = sanitizeError({ code: '22P02', message: 'invalid input syntax for type uuid: "x"' });

            expect(error.code).toEqual(ErrorCode.BAD_REQUEST);
        });

        it.each([
            { code: '23505' },
            { code: 'ER_DUP_ENTRY', errno: 1062 },
            { code: 'SQLITE_CONSTRAINT_UNIQUE' },
            { code: 'SQLITE_CONSTRAINT_PRIMARYKEY' },
        ])('should map the unique violation $code to a conflict', (input) => {
            const error = sanitizeError({ ...input, message: 'duplicate key value' });

            expect(error.code).toEqual(ErrorCode.ENTITY_CONFLICT);
            expect(error.message).not.toContain('duplicate key value');
        });

        it.each([
            ['a conflict', new EntityConflictError({ entity: 'role' }), ErrorCode.ENTITY_CONFLICT],
            ['a missing row', new EntityNotFoundError({ entity: 'role' }), ErrorCode.ENTITY_NOT_FOUND],
            ['a refused value', new EntityValidationError('The value is too long.'), ErrorCode.BAD_REQUEST],
            [
                'a reference naming no row',
                new EntityRelationError({
                    message: 'The user does not exist.',
                    cause: EntityRelationLookupError.notFound('user', ['userId']),
                }),
                ErrorCode.ENTITY_RELATION_INVALID,
            ],
            [
                'a violated foreign key',
                new EntityRelationError({
                    entity: 'role',
                    cause: new QueryFailedError('DELETE ...', [], Object.assign(new Error('violates foreign key'), { code: '23503' })),
                }),
                ErrorCode.ENTITY_RELATION_INVALID,
            ],
        ])('should map %s of a repository', (_label, input, code) => {
            const error = sanitizeError(input);

            expect(error.code).toEqual(code);
            expect(error.message).toEqual(input.message);
        });

        it('should name the field of a refused value', () => {
            const error = sanitizeError(new EntityValidationError({
                message: 'The value is too long.',
                property: 'displayName',
            }));

            expect(error.code).toEqual(ErrorCode.BAD_REQUEST);
            expect(serializeError(error).issues).toMatchObject([{ path: ['displayName'], message: 'The value is too long.' }]);
        });

        it('should name the relation of a violated foreign key', () => {
            const error = sanitizeError(new EntityRelationError({
                entity: 'role',
                relation: 'realm',
                cause: new QueryFailedError('INSERT ...', [], Object.assign(new Error('violates foreign key'), { code: '23503' })),
            }));

            expect(error.code).toEqual(ErrorCode.ENTITY_RELATION_INVALID);
            expect(error.message).toEqual('A relation of the role does not hold. Relation: realm.');
        });

        it('should map a typeorm query failure by its driver code', () => {
            const driverError = Object.assign(new Error('No space left on device'), { code: 'ER_DISK_FULL', errno: 1021 });
            const error = sanitizeError(new QueryFailedError('INSERT ...', [], driverError));

            expect(error.code).toEqual(ErrorCode.STORAGE_INSUFFICIENT);
        });

        it('should not read a code which is not a plain token', () => {
            const error = sanitizeError({ code: '22P02 invalid input', message: 'x' });

            expect(error.code).toEqual(ErrorCode.INTERNAL_ERROR);
        });

        it('should keep a server-authored adapter refusal internal', () => {
            const error = sanitizeError(AdapterError.conditionDetached('custom'));

            expect(error.code).toEqual(ErrorCode.INTERNAL_ERROR);
        });

        it.each([
            { name: 'keyResolverUnsupported', input: AdapterError.keyResolverUnsupported('sorts', 'attributes.department') },
            { name: 'keyResolverElemMatchUnsupported', input: AdapterError.keyResolverElemMatchUnsupported('attributes.department') },
            { name: 'keyResolverPrefixUnsupported', input: AdapterError.keyResolverPrefixUnsupported('attributes') },
            { name: 'an unknown codec', input: CodecError.notResolvable('unknown') },
        ])('should map the traced rapiq refusal $name to a bad request with its issues', ({ input }) => {
            expect(input.issues.length).toBeGreaterThan(0);

            const error = sanitizeError(input);

            expect(error.code).toEqual(ErrorCode.BAD_REQUEST);
            expect(error.message).toEqual(input.message);
            expect(error.issues).toEqual(input.issues);
        });

        it('should map a parse failure to a bad request even without a trace', () => {
            const error = sanitizeError(ParseError.syntaxInvalid());

            expect(error.code).toEqual(ErrorCode.BAD_REQUEST);
        });

        it.each([
            { name: 'featureUnsupported', input: AdapterError.featureUnsupported('filters:mod') },
            { name: 'outputValueUnreadable', input: AdapterError.outputValueUnreadable('count') },
            { name: 'a trace-less codec error', input: new CodecError('codec misconfigured') },
            { name: 'a schema error', input: SchemaError.notResolvable('user') },
        ])('should keep the trace-less rapiq error $name internal', ({ input }) => {
            const error = sanitizeError(input);

            expect(error.code).toEqual(ErrorCode.INTERNAL_ERROR);
        });

        it('should map an upstream response failure to an upstream error', () => {
            const error = sanitizeError(createUpstreamResponseError({ error: 'invalid_request' }));

            expect(error.code).toEqual(ErrorCode.UPSTREAM_ERROR);
        });

        it('should map an upstream transport failure to an upstream error', () => {
            const error = sanitizeError(createUpstreamNetworkError());

            expect(error.code).toEqual(ErrorCode.UPSTREAM_ERROR);
            expect(httpStatusFromCode(error.code)).toEqual(502);
        });

        it('should map an upstream call that ran out of time to an upstream timeout', () => {
            const error = sanitizeError(createUpstreamTimeoutError());

            expect(error.code).toEqual(ErrorCode.UPSTREAM_TIMEOUT);
            expect(httpStatusFromCode(error.code)).toEqual(504);
            expect(error.message).not.toContain(UPSTREAM_URL);
        });

        it('should not expose the upstream url on an upstream error', () => {
            const error = sanitizeError(createUpstreamResponseError({ error: 'invalid_request' }));

            expect(error.message).not.toContain(UPSTREAM_URL);
        });

        it('should still map a framework http error by its status', () => {
            const error = sanitizeError(new NotFoundError());

            expect(error.code).toEqual(ErrorCode.ENTITY_NOT_FOUND);
        });
    });

    describe('describeError', () => {
        it('should describe the upstream status and body', () => {
            const output = describeError(createUpstreamResponseError({
                error: 'invalid_request',
                error_description: 'redirect_uri mismatch',
            }));

            expect(output).toContain('upstream status: 400');
            expect(output).toContain('"error":"invalid_request"');
            expect(output).toContain('redirect_uri mismatch');
        });

        it('should describe the cause chain down to the syscall reason', () => {
            const output = describeError(createUpstreamNetworkError());

            expect(output).toContain('fetch failed');
            expect(output).toContain('connect ECONNREFUSED 193.196.29.104:80');
            expect(output).toContain('ECONNREFUSED');
        });

        it('should prepend the headline when one is supplied', () => {
            const output = describeError(new Error('boom'), 'token exchange failed');

            expect(output.startsWith('token exchange failed')).toBeTruthy();
            expect(output).toContain('boom');
        });

        it('should truncate an oversized upstream body', () => {
            const output = describeError(createUpstreamResponseError('x'.repeat(4000)));

            expect(output.length).toBeLessThan(3000);
        });

        it('should terminate on a cyclic cause chain', () => {
            const first = new Error('first');
            const second = new Error('second', { cause: first });

            first.cause = second;

            const output = describeError(first);

            expect(output).toContain('second');
        });

        it('should describe an arbitrary thrown value', () => {
            expect(describeError('boom')).toContain('boom');
        });
    });
});
