/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { encodePathSegment } from '../../../helpers/index.ts';
import type { IdentityProvider, IdentityProviderAccount } from '@authup/core-kit';
import type { OAuth2TokenGrantResponse } from '@authup/specs';
import { buildIdentityProviderAuthorizePath } from '@authup/core-kit';
import { base64URLEncode } from '@authup/kit';
import { cleanDoubleSlashes } from '../../../utils/index.ts';
import type { APIRequestOptions, BaseAPIContext, EntityRecordResponse } from '../../types-base.ts';
import { EntityAPI } from '../../entity-api.ts';
import { createOrUpdateEntity, getEntityStats } from '../../entity-request.ts';
import type { EntityStatsQuery, EntityStatsResponse } from '../../stats/index.ts';
import type {
    IIdentityProviderAPI,
    IdentityProviderAuthorizeUriOptions,
    IdentityProviderCreatePayload,
    IdentityProviderLinkConfirmPayload,
    IdentityProviderLinkRequestResponse,
    IdentityProviderSavePayload,
    IdentityProviderUpdatePayload,
} from './types.ts';
import { buildRequestConfig } from '../../utils.ts';

export class IdentityProviderAPI
    extends EntityAPI<IdentityProvider, IdentityProviderCreatePayload, IdentityProviderUpdatePayload>
    implements IIdentityProviderAPI {
    constructor(context?: BaseAPIContext) {
        super('identity-providers', context);
    }

    getStats(query: EntityStatsQuery<IdentityProvider> = {}, options?: APIRequestOptions): Promise<EntityStatsResponse> {
        return getEntityStats(this.client, this.path, query, options);
    }

    getAuthorizeUri(id: IdentityProvider['id'], options: IdentityProviderAuthorizeUriOptions = {}): string {
        const url = cleanDoubleSlashes(`${this.client.getBaseURL()}/${buildIdentityProviderAuthorizePath(encodePathSegment(id))}`);

        if (options.codeRequest) {
            return `${url}?codeRequest=${base64URLEncode(JSON.stringify(options.codeRequest))}`;
        }

        if (options.userCode) {
            return `${url}?user_code=${encodeURIComponent(options.userCode)}`;
        }

        return url;
    }

    async createLinkRequest(id: IdentityProvider['id'], options?: APIRequestOptions): Promise<IdentityProviderLinkRequestResponse> {
        const response = await this.client.post(`identity-providers/${encodePathSegment(id)}/link-request`, undefined, buildRequestConfig(options));

        return response.data;
    }

    async completeLogin(id: IdentityProvider['id'], options?: APIRequestOptions): Promise<OAuth2TokenGrantResponse> {
        // No payload: the pending login rides a cookie the callback set, which
        // the browser sends with this same-origin request.
        const response = await this.client.post(`identity-providers/${encodePathSegment(id)}/login-complete`, undefined, buildRequestConfig(options));

        return response.data;
    }

    async confirmLinkRequest(
        id: IdentityProvider['id'],
        handle: string,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<IdentityProviderAccount>> {
        const payload : IdentityProviderLinkConfirmPayload = { handle };
        const response = await this.client.post(`identity-providers/${encodePathSegment(id)}/link-confirm`, payload, buildRequestConfig(options));

        return response.data;
    }

    createOrUpdate(
        idOrName: string,
        data: IdentityProviderSavePayload,
        options?: APIRequestOptions,
    ): Promise<EntityRecordResponse<IdentityProvider>> {
        return createOrUpdateEntity(this.client, this.path, idOrName, data, options);
    }
}
