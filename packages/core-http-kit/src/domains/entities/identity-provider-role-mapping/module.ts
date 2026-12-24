/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { IdentityProviderRoleMapping } from '@authup/core-kit';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    updateEntityVerbatim,
} from '../../entity-request.ts';
import type { EntitySchemaResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    IIdentityProviderRoleMappingAPI,
    IdentityProviderRoleMappingCreatePayload,
    IdentityProviderRoleMappingUpdatePayload,
} from './types.ts';

export class IdentityProviderRoleMappingAPI extends BaseAPI implements IIdentityProviderRoleMappingAPI {
    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'identity-provider-role-mappings', options);
    }

    getMany(
        data: EntityQueryInput<IdentityProviderRoleMapping>,
        options?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<IdentityProviderRoleMapping>> {
        return getEntityCollection(this.client, 'identity-provider-role-mappings', data, options);
    }

    getOne(id: IdentityProviderRoleMapping['id'], record?: EntityQueryInput<IdentityProviderRoleMapping>, options?: APIRequestOptions): Promise<EntityRecordResponse<IdentityProviderRoleMapping>> {
        return getEntity(this.client, 'identity-provider-role-mappings', id, record, options);
    }

    delete(id: IdentityProviderRoleMapping['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<IdentityProviderRoleMapping>> {
        return deleteEntity(this.client, 'identity-provider-role-mappings', id, options);
    }

    create(
        data: IdentityProviderRoleMappingCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<IdentityProviderRoleMapping>> {
        return createEntity(this.client, 'identity-provider-role-mappings', data, options);
    }

    update(
        id: IdentityProviderRoleMapping['id'],
        data: IdentityProviderRoleMappingUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<IdentityProviderRoleMapping>> {
        return updateEntityVerbatim(this.client, 'identity-provider-role-mappings', id, data, options);
    }
}
