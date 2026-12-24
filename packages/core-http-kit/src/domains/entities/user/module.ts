/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { EntityQueryInput } from '../../../helpers/index.ts';
import type { User } from '@authup/core-kit';
import { nullifyEmptyObjectProperties } from '../../../utils/index.ts';
import { BaseAPI } from '../../base.ts';
import {
    createEntity,
    createOrUpdateEntity,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
    getEntityStats,
    updateEntity,
} from '../../entity-request.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, EntityCollectionResponse, EntityRecordResponse } from '../../types-base.ts';
import type {
    ActivateResponse,
    IUserAPI,
    PasswordForgotPayload,
    PasswordForgotResponse,
    PasswordResetPayload,
    PasswordResetResponse,
    RegisterPayload,
    RegisterResponse,
    UserCreatePayload,
    UserSavePayload,
    UserUpdatePayload,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class UserAPI extends BaseAPI implements IUserAPI {
    getStats(query: EntityStatsQuery<User> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, 'users', query, options);
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, 'users', options);
    }

    getMany(
        options?: EntityQueryInput<User>,
        requestOptions?: APIRequestOptions,
    ): Promise<EntityCollectionResponse<User>> {
        return getEntityCollection(this.client, 'users', options, requestOptions);
    }

    getOne(
        id: User['id'],
        options?: EntityQueryInput<User>,
        requestOptions?: APIRequestOptions,
    ): Promise<EntityRecordResponse<User>> {
        return getEntity(this.client, 'users', id, options, requestOptions);
    }

    delete(
        id: User['id'],
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<User>> {
        return deleteEntity(this.client, 'users', id, options);
    }

    create(
        data: UserCreatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<User>> {
        return createEntity(this.client, 'users', data, options);
    }

    update(
        id: User['id'],
        data: UserUpdatePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<User>> {
        return updateEntity(this.client, 'users', id, data, options);
    }

    createOrUpdate(
        idOrName: string,
        data: UserSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<User>> {
        return createOrUpdateEntity(this.client, 'users', idOrName, data, options);
    }

    // ---------------------------------------------------------------------------

    async activate(
        token: string,
        options?: APIRequestOptions,
    ): Promise<ActivateResponse> {
        const response = await this.client.post('activate', { token }, buildRequestConfig(options));

        return response.data;
    }

    async register(
        data: RegisterPayload,
        options?: APIRequestOptions,
    ): Promise<RegisterResponse> {
        const response = await this.client.post('register', nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async passwordForgot(
        data: PasswordForgotPayload,
        options?: APIRequestOptions,
    ) : Promise<PasswordForgotResponse> {
        const response = await this.client.post('password-forgot', nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }

    async passwordReset(
        data: PasswordResetPayload,
        options?: APIRequestOptions,
    ) : Promise<PasswordResetResponse> {
        const response = await this.client.post('password-reset', nullifyEmptyObjectProperties(data), buildRequestConfig(options));

        return response.data;
    }
}
