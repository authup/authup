/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OpenIDClaims } from '@authup/specs';
import type { IOAuth2OpenIDClaimsResolver } from '../../../../../core/index.ts';

export type UserInfoControllerContext = {
    claimsResolver: IOAuth2OpenIDClaimsResolver,
};

export type UserInfoResponse = OpenIDClaims & {
    sub: string,
    /**
     * The user id, the same as `sub`.
     *
     * @deprecated Read `sub`. Sent for relying parties written against the
     * record-shaped answer before #4132; removed in a later release.
     */
    id: string,
};
