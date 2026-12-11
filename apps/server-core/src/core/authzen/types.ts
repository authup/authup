/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionCheckerService } from '../identity/index.ts';

export type AuthZENServiceContext = {
    checker: Pick<IPermissionCheckerService, 'safeCheckDefinition'>,
};

export type AuthZENServiceResult<T> = {
    data: T,
    /**
     * The next instant a clock-dependent policy could change the answer.
     */
    expiresAt?: Date,
};
