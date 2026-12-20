/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IOAuth2OpenIDClaimsResolver } from '../../../../../core/index.ts';

export type UserInfoControllerContext = {
    claimsResolver: IOAuth2OpenIDClaimsResolver,
};
