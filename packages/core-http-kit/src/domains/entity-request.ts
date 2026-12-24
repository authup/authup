/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { EntityQueryInput } from '../helpers/index.ts';
import { buildQueryString, encodePathSegment } from '../helpers/index.ts';
import { nullifyEmptyObjectProperties } from '../utils/index.ts';
import { buildStatsURL } from './stats/index.ts';
import type { EntitySchemaResponse, EntityStatsQuery, EntityStatsResponse } from './stats/index.ts';
import type {
    APIRequestOptions,
    ApiTransport,
    EntityCollectionResponse,
    EntityRecordResponse,
} from './types-base.ts';
import { buildRequestConfig } from './utils.ts';

/*
 * The verbs the entity sub-APIs share, keyed by the collection path.
 *
 * Functions rather than methods of BaseAPI: every sub-API extends that class,
 * so a verb there would exist on APIs whose contract does not have it.
 */

export async function getEntityStats<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    query?: EntityStatsQuery<T>,
    options?: APIRequestOptions,
): Promise<EntityStatsResponse> {
    const response = await client.get(buildStatsURL(path, query), buildRequestConfig(options));

    return response.data;
}

export async function getEntitySchema(
    client: ApiTransport,
    path: string,
    options?: APIRequestOptions,
): Promise<EntitySchemaResponse> {
    const response = await client.get(`${path}/@schema`, buildRequestConfig(options));

    return response.data;
}

export async function getEntityCollection<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    query?: EntityQueryInput<T>,
    options?: APIRequestOptions,
): Promise<EntityCollectionResponse<T>> {
    const response = await client.get(`${path}${buildQueryString(query)}`, buildRequestConfig(options));

    return response.data;
}

export async function getEntity<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    id: string,
    query?: EntityQueryInput<T>,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    const response = await client.get(`${path}/${encodePathSegment(id)}${buildQueryString(query)}`, buildRequestConfig(options));

    return response.data;
}

export async function deleteEntity<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    id: string,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    const response = await client.delete(`${path}/${encodePathSegment(id)}`, buildRequestConfig(options));

    return response.data;
}

export async function createEntity<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    data: ObjectLiteral,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    return createEntityVerbatim(client, path, nullifyEmptyObjectProperties(data), options);
}

/**
 * Sends an empty string as is, where {@link createEntity} sends `null`.
 */
export async function createEntityVerbatim<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    data: ObjectLiteral,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    const response = await client.post(path, data, buildRequestConfig(options));

    return response.data;
}

export async function updateEntity<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    id: string,
    data: ObjectLiteral,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    return updateEntityVerbatim(client, path, id, nullifyEmptyObjectProperties(data), options);
}

/**
 * Sends an empty string as is, where {@link updateEntity} sends `null`.
 */
export async function updateEntityVerbatim<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    id: string,
    data: ObjectLiteral,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    const response = await client.post(`${path}/${encodePathSegment(id)}`, data, buildRequestConfig(options));

    return response.data;
}

export async function createOrUpdateEntity<T extends ObjectLiteral>(
    client: ApiTransport,
    path: string,
    idOrName: string,
    data: ObjectLiteral,
    options?: APIRequestOptions,
): Promise<EntityRecordResponse<T>> {
    const response = await client.put(`${path}/${encodePathSegment(idOrName)}`, nullifyEmptyObjectProperties(data), buildRequestConfig(options));

    return response.data;
}
