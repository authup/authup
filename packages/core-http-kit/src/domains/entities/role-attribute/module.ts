/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RoleAttribute } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IRoleAttributeAPI, RoleAttributeCreatePayload, RoleAttributeUpdatePayload } from './types.ts';

export class RoleAttributeAPI extends EntityAPI<RoleAttribute, RoleAttributeCreatePayload, RoleAttributeUpdatePayload> implements IRoleAttributeAPI {
    constructor(context?: BaseAPIContext) {
        super('role-attributes', context);
    }
}
