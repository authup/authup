/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';

/**
 * The message an endpoint answered with: an OAuth2 `error` and its
 * description where there is one, else the error's own message.
 */
export function describeClientTestError(error: unknown) : string {
    if (isObject(error) && isObject(error.response) && isObject(error.response.data)) {
        const { data } = error.response;

        if (typeof data.error === 'string') {
            return typeof data.error_description === 'string' ?
                `${data.error}: ${data.error_description}` :
                data.error;
        }

        if (typeof data.message === 'string') {
            return data.message;
        }
    }

    return error instanceof Error ? error.message : String(error);
}
