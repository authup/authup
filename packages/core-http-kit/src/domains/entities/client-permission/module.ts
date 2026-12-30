/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientPermission } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { ClientPermissionCreatePayload, ClientPermissionUpdatePayload, IClientPermissionAPI } from './types.ts';

export class ClientPermissionAPI
    extends EntityAPI<ClientPermission, ClientPermissionCreatePayload, ClientPermissionUpdatePayload>
    implements IClientPermissionAPI {
    constructor(context?: BaseAPIContext) {
        super('client-permissions', context);
    }
}
