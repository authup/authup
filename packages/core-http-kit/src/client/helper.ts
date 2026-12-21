/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import { OAuth2ErrorCode } from '@authup/specs';
import type { ClientError } from 'hapic';
import { isClientErrorDueNetworkIssue, isClientError as isError } from 'hapic';

export function isClientError(input: unknown) : input is ClientError {
    return isError(input);
}

export { isClientErrorDueTimeout } from 'hapic';

/**
 * Whether a request failed without the server refusing it: it got no answer
 * (the connection failed or timed out), or a 408, 429 or 5xx. Such a failure
 * says nothing about the token the request carried.
 */
export function isClientErrorDueOutage(input: unknown) : boolean {
    if (isObject(input) && isObject(input.response) && typeof input.response.status === 'number') {
        const { status } = input.response;

        return status === 408 || status === 429 || status >= 500;
    }

    return isClientErrorDueNetworkIssue(input);
}

const GRANT_REFUSAL_CODES : string[] = [
    OAuth2ErrorCode.INVALID_GRANT,
    OAuth2ErrorCode.INVALID_CLIENT,
    OAuth2ErrorCode.UNAUTHORIZED_CLIENT,
];

/**
 * Whether the token endpoint refused the grant itself: a 401, or a 400
 * carrying an RFC 6749 section 5.2 code that says the presented token or
 * client is unusable. Only such an answer ends a session. Any other one (a
 * 403 from a WAF, a 404 from an ingress without a route) says nothing about
 * the token, and neither does a request that got no answer.
 */
export function isClientErrorDueGrantRefusal(input: unknown) : boolean {
    if (!isObject(input) || !isObject(input.response) || typeof input.response.status !== 'number') {
        return false;
    }

    const { status, data } = input.response;

    if (status === 401) {
        return true;
    }

    return status === 400 &&
        isObject(data) &&
        typeof data.error === 'string' &&
        GRANT_REFUSAL_CODES.includes(data.error);
}

/**
 * Whether a failed token refresh ends the session: the grant was refused, or
 * the attempt failed without any HTTP answer that was not an outage (it gave
 * up before sending, say for want of a refresh token). Every other answer
 * keeps the tokens for a later attempt.
 */
export function isClientErrorEndingSession(input: unknown) : boolean {
    if (isClientErrorDueGrantRefusal(input)) {
        return true;
    }

    if (isObject(input) && isObject(input.response)) {
        return false;
    }

    return !isClientErrorDueOutage(input);
}
