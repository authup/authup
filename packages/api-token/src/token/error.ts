/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AuthupError, ErrorCode } from '@authup/errors';

/** A value with the app's prefix that is no usable token: unknown, revoked, expired, damaged or of a creator it cannot act as. */
export class ApiTokenError extends AuthupError {
    static invalid() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_INVALID, message: 'The API token is not known.' });
    }

    static expired() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_EXPIRED, message: 'The API token has expired.' });
    }

    /** The storage lost or changed what the token acts as. */
    static damaged() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_INVALID, message: 'The stored API token is incomplete.' });
    }

    static creatorInactive() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_INACTIVE, message: 'The creator of the API token is not active.' });
    }

    /** The app has no `resolveCreatorSnapshot`. */
    static creatorUnsupported() : ApiTokenError {
        return new ApiTokenError({ code: ErrorCode.JWT_INACTIVE, message: 'API tokens acting as their creator are not accepted here.' });
    }
}
