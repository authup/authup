/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientError } from 'hapic';
import { cloneClientError, isClientError, stripClientError } from 'hapic';

// Upstream: tada5hi/hapic#1162 (local recursion until cause: true strips a ClientError cause)
/**
 * The default `errorTransform` of a `Client`: the request is reduced to
 * method and url, so the headers (the Authorization header, a client
 * secret in Basic) and the body (a password, a refresh token) never reach
 * a logger or a serializer. The cause is kept, since it names why a
 * request never got an answer (refused connection, timeout); a ClientError
 * found there is stripped the same way, which hapic does not do.
 */
export function stripClientErrorRequest<T = any>(error: ClientError<T>): ClientError<T> {
    const output = stripClientError(error, { cause: true });

    if (!isClientError(error.cause)) {
        return output;
    }

    return cloneClientError(output, { cause: stripClientErrorRequest(error.cause) });
}
