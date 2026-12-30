/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserRole } from '@authup/core-kit';
import { EntityAPISlim } from '../../entity-api-slim.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IUserRoleAPI, UserRoleCreatePayload } from './types.ts';

export class UserRoleAPI extends EntityAPISlim<UserRole, UserRoleCreatePayload> implements IUserRoleAPI {
    constructor(context?: BaseAPIContext) {
        super('user-roles', context);
    }
}
