/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isClientErrorDueTimeout } from '@authup/core-http-kit';
import {
    UpstreamError,
    UpstreamTimeoutError,
    isUpstreamError,
    isUpstreamTimeoutError,
} from '@authup/errors';
import { isObject } from '@authup/kit';
import { VouchlyErrorCode, isVouchlyError } from 'vouchly';

const CAUSE_DEPTH_MAX = 10;

function findCause<T>(input: unknown, match: (value: unknown) => value is T) : T | undefined {
    let current = input;

    for (let i = 0; i < CAUSE_DEPTH_MAX && isObject(current); i++) {
        if (match(current)) {
            return current;
        }

        current = current.cause;
    }

    return undefined;
}

function isTimeout(input: unknown) : input is Error {
    return (isVouchlyError(input) && input.code === VouchlyErrorCode.TIMEOUT) ||
        isClientErrorDueTimeout(input);
}

/**
 * The upstream error the cause chain of `input` holds or stands for: a
 * request that ran out of time is an UpstreamTimeoutError, an upstream error
 * raised deeper is surfaced as is. Undefined for any other failure.
 */
export function findUpstreamError(input: unknown) : UpstreamError | UpstreamTimeoutError | undefined {
    if (findCause(input, isTimeout)) {
        return new UpstreamTimeoutError({ cause: input });
    }

    return findCause(input, isUpstreamTimeoutError) ?? findCause(input, isUpstreamError);
}

/**
 * Maps the failure of a request to authup onto the error the adapters answer
 * with: an UpstreamTimeoutError (504) when it ran out of time, an
 * UpstreamError (502) otherwise. The status and the message authup answered,
 * or the address it was asked at, stay on the `cause`.
 */
export function toUpstreamError(input: unknown) : UpstreamError | UpstreamTimeoutError {
    return findUpstreamError(input) ?? new UpstreamError({ cause: input });
}
