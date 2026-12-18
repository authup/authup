/*
 * Copyright (c) 2024-2024.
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

import type { Permission } from '@authup/core-kit';

export type PermissionAPICheckResponse = {
    status: 'success' | 'error',
    data?: Record<string, any>
};

// Mirrors `PermissionValidator` mounts in @authup/core-kit.
export type PermissionCreatePayload = Pick<Permission, 'name'> &
    Partial<Pick<Permission, 'displayName' | 'description' | 'clientId' | 'realmId' | 'pathId' | 'decisionStrategy'>>;
export type PermissionUpdatePayload = Partial<PermissionCreatePayload>;
export type PermissionSavePayload = PermissionCreatePayload;

export interface IPermissionAPI extends IEntityAPI<Permission, PermissionCreatePayload, PermissionUpdatePayload>,
    IEntitySchemaAPI, IEntityStatsAPI<Permission> {
    createOrUpdate(idOrName: string, data: PermissionSavePayload, options?: APIRequestOptions) : Promise<EntityRecordResponse<Permission>>;
    getOne(id: Permission['id'], record?: EntityQueryInput<Permission>, options?: ClientOwnedRequestOptions) : Promise<EntityRecordResponse<Permission>>;
    check(idOrName: string, data?: Record<string, any>, options?: ClientOwnedRequestOptions) : Promise<PermissionAPICheckResponse>;
}
