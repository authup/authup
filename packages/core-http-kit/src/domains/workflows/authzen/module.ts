/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthZENConfiguration,
    AuthZENEvaluationRequest,
    AuthZENEvaluationResponse,
    AuthZENEvaluationsBatchRequest,
    AuthZENEvaluationsRequest,
    AuthZENEvaluationsResponse,
} from '@authup/access';
import {
    AUTHZEN_CONFIGURATION_PATH,
    AUTHZEN_EVALUATIONS_PATH,
    AUTHZEN_EVALUATION_PATH,
    readAuthZENMaxAge,
} from '@authup/access';
import { BaseAPI } from '../../base.ts';
import type { APIRequestOptions, ApiTransport } from '../../types-base.ts';
import { buildRequestConfig } from '../../utils.ts';
import type { AuthZENResponseWithMaxAge, IAuthZENAPI } from './types.ts';

async function postWithMaxAge<T>(
    client: ApiTransport,
    path: string,
    payload: unknown,
    options?: APIRequestOptions,
) : Promise<AuthZENResponseWithMaxAge<T>> {
    const response = await client.post(path, payload, buildRequestConfig(options));

    const maxAge = readAuthZENMaxAge(response.headers.get('cache-control'));

    return {
        data: response.data,
        ...(typeof maxAge === 'number' ? { maxAge } : {}),
    };
}

/**
 * The AuthZEN 1.0 decision point authup serves. Its paths carry no id, so no
 * segment needs encoding.
 */
export class AuthZENAPI extends BaseAPI implements IAuthZENAPI {
    async getConfiguration(options?: APIRequestOptions) : Promise<AuthZENConfiguration> {
        const response = await this.client.get(AUTHZEN_CONFIGURATION_PATH, buildRequestConfig(options));

        return response.data;
    }

    async evaluate(
        payload: AuthZENEvaluationRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENEvaluationResponse> {
        const { data } = await this.evaluateWithMaxAge(payload, options);

        return data;
    }

    async evaluateWithMaxAge(
        payload: AuthZENEvaluationRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationResponse>> {
        return postWithMaxAge(this.client, AUTHZEN_EVALUATION_PATH, payload, options);
    }

    evaluateMany(
        payload: AuthZENEvaluationsBatchRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENEvaluationsResponse>;

    evaluateMany(
        payload: AuthZENEvaluationsRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENEvaluationsResponse | AuthZENEvaluationResponse>;

    async evaluateMany(
        payload: AuthZENEvaluationsRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENEvaluationsResponse | AuthZENEvaluationResponse> {
        const { data } = await this.evaluateManyWithMaxAge(payload, options);

        return data;
    }

    evaluateManyWithMaxAge(
        payload: AuthZENEvaluationsBatchRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationsResponse>>;

    evaluateManyWithMaxAge(
        payload: AuthZENEvaluationsRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationsResponse | AuthZENEvaluationResponse>>;

    async evaluateManyWithMaxAge(
        payload: AuthZENEvaluationsRequest,
        options?: APIRequestOptions,
    ) : Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationsResponse | AuthZENEvaluationResponse>> {
        return postWithMaxAge(this.client, AUTHZEN_EVALUATIONS_PATH, payload, options);
    }
}
