/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RolePermission } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IRolePermissionAPI, RolePermissionCreatePayload, RolePermissionUpdatePayload } from './types.ts';

export class RolePermissionAPI
    extends EntityAPI<RolePermission, RolePermissionCreatePayload, RolePermissionUpdatePayload>
    implements IRolePermissionAPI {
    constructor(context?: BaseAPIContext) {
        super('role-permissions', context);
    }
}
