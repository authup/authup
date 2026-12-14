/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BearerTokenMalformedError } from '@authup/errors';

// the b64token of RFC 6750 section 2.1, after the scheme and one or more spaces
const BEARER_PATTERN = /^bearer +([A-Za-z0-9\-._~+/]+=*)$/i;

export function extractBearerToken(authorization: string | undefined): string | undefined {
    if (typeof authorization !== 'string') {
        return undefined;
    }

    const spaceIndex = authorization.indexOf(' ');

    if (spaceIndex === -1) {
        throw new BearerTokenMalformedError();
    }

    const scheme = authorization.substring(0, spaceIndex);

    if (scheme.toLowerCase() !== 'bearer') {
        throw new BearerTokenMalformedError(
            'Only Bearer tokens are accepted as authentication method.',
        );
    }

    if (authorization.length === spaceIndex + 1) {
        throw new BearerTokenMalformedError('The bearer token value is empty.');
    }

    const match = BEARER_PATTERN.exec(authorization);

    if (!match || !match[1]) {
        throw new BearerTokenMalformedError('The bearer token value is not a single token.');
    }

    return match[1];
}
