/*
 * Copyright (c) 2023-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RequestOptions } from 'hapic';

type RetryState = {
    retryCount: number,
    /**
     * The request was sent with the Authorization header the hook held at
     * that moment, i.e. it rides on the session and not on a credential of
     * its own.
     */
    session?: boolean
};
export function getClientRequestRetryState(
    config: Partial<RequestOptions> & { retry?: Partial<RetryState> },
) : RetryState {
    const currentState = config.retry || {};

    currentState.retryCount = currentState.retryCount || 0;

    config.retry = currentState;

    return currentState as RetryState;
}

/**
 * Whether sending the request a second time cannot repeat a write
 * (RFC 9110 section 9.2.1).
 */
export function isSafeRequestMethod(method?: string) : boolean {
    const normalized = (method || 'GET').toUpperCase();

    return normalized === 'GET' || normalized === 'HEAD' || normalized === 'OPTIONS';
}
