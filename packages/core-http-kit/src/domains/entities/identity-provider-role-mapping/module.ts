/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProviderRoleMapping } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IIdentityProviderRoleMappingAPI, IdentityProviderRoleMappingCreatePayload, IdentityProviderRoleMappingUpdatePayload } from './types.ts';

export class IdentityProviderRoleMappingAPI
    extends EntityAPI<IdentityProviderRoleMapping, IdentityProviderRoleMappingCreatePayload, IdentityProviderRoleMappingUpdatePayload>
    implements IIdentityProviderRoleMappingAPI {
    constructor(context?: BaseAPIContext) {
        super('identity-provider-role-mappings', context);
    }
}
