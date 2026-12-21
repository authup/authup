/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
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
