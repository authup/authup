/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { User } from '@authup/core-kit';
import { nullifyEmptyObjectProperties } from '../../../utils/index.ts';
import { EntityAPI } from '../../entity-api.ts';
import { createOrUpdateEntity, getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type { APIRequestOptions, BaseAPIContext, EntityRecordResponse } from '../../types-base.ts';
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

export class UserAPI extends EntityAPI<User, UserCreatePayload, UserUpdatePayload> implements IUserAPI {
    constructor(context?: BaseAPIContext) {
        super('users', context);
    }

    getStats(query: EntityStatsQuery<User> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    createOrUpdate(
        idOrName: string,
        data: UserSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<User>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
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
