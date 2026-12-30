/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserPermission } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IUserPermissionAPI, UserPermissionCreatePayload, UserPermissionUpdatePayload } from './types.ts';

export class UserPermissionAPI
    extends EntityAPI<UserPermission, UserPermissionCreatePayload, UserPermissionUpdatePayload>
    implements IUserPermissionAPI {
    constructor(context?: BaseAPIContext) {
        super('user-permissions', context);
    }
}
