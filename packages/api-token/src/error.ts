/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AuthupError, ErrorCode } from '@authup/errors';

/** A value with the app's prefix that is no usable token: unknown, revoked, expired or of an inactive owner. */
export class ApiTokenError extends AuthupError {
    static invalid() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_INVALID, message: 'The API token is not known.' });
    }

    static expired() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_EXPIRED, message: 'The API token has expired.' });
    }

    static inactive() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_INACTIVE, message: 'The owner of the API token is not active.' });
    }
}
