/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientError } from 'hapic';
import { cloneClientError, isClientError } from 'hapic';

/**
 * The default `errorTransform` of a `Client`: the request is reduced to
 * method and url, so the headers (the Authorization header, a client
 * secret in Basic) and the body (a password, a refresh token) never reach
 * a logger or a serializer. Unlike hapic's `stripClientError`, the cause
 * is kept, since it names why a request never got an answer (refused
 * connection, timeout); a ClientError found there is stripped the same way.
 *
 * Upstream: tada5hi/hapic#1148 (local transformer until stripClientError can keep the cause)
 */
export function stripClientErrorRequest<T = any>(error: ClientError<T>): ClientError<T> {
    const cause = isClientError(error.cause) ?
        stripClientErrorRequest(error.cause) :
        error.cause;

    return cloneClientError(error, {
        request: {
            method: error.request?.method,
            url: error.request?.url,
        },
        cause,
    });
}
