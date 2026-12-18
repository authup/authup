/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IEntitySchemaAPI, IEntityStatsAPI } from '../../stats/index.ts';
import type {
    APIRequestOptions,
    ClientOwnedRequestOptions,
    EntityRecordResponse,
    IEntityAPI,
} from '../../types-base.ts';
import type { EntityQueryInput } from '../../../helpers/index.ts';

import type { Role } from '@authup/core-kit';

// Mirrors `RoleValidator` mounts in @authup/core-kit.
export type RoleCreatePayload = Pick<Role, 'name'> &
    Partial<Pick<Role, 'displayName' | 'description' | 'clientId' | 'realmId' | 'pathId' | 'attributes'>>;
export type RoleUpdatePayload = Partial<RoleCreatePayload>;
export type RoleSavePayload = RoleCreatePayload;

export interface IRoleAPI extends IEntityAPI<Role, RoleCreatePayload, RoleUpdatePayload>,
    IEntitySchemaAPI, IEntityStatsAPI<Role> {
    getOne(id: Role['id'], record?: EntityQueryInput<Role>, options?: ClientOwnedRequestOptions) : Promise<EntityRecordResponse<Role>>;
    createOrUpdate(idOrName: string, data: RoleSavePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<Role>>;
}
