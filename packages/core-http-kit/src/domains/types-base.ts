/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { SchemaDescription } from '@rapiq/core';
import type { AuthorizationHeader, RequestBaseOptions, Response } from 'hapic';
import type { EntityQueryInput } from '../helpers/index.ts';

/**
 * Response-scoped extras of an entity-record response. `schema` is the
 * endpoint's queryable vocabulary (issue #1649) — the static allow-list
 * upper bound; relation capabilities are referenced by target schema
 * name (`relations.schemas`) instead of being expanded inline, so
 * nested vocabulary is looked up on that entity's own endpoints.
 */
export type EntityRecordMeta = Record<string, any> & {
    schema?: SchemaDescription,
};

/**
 * The wire shape of every entity-record response: the record under
 * `data`, response-scoped extras under `meta` (mirroring
 * `EntityCollectionResponse`).
 */
export type EntityRecordResponse<R, M extends Record<string, any> = EntityRecordMeta> = {
    data: R,
    meta: M,
};

export type EntityCollectionMeta = {
    limit?: number,
    offset?: number,
    total: number,
    schema?: SchemaDescription,
};

/**
 * The wire shape of every entity-collection response. A server answering
 * more under `meta` passes its own `M`, e.g.
 * `EntityCollectionMeta & { now: string }`.
 */
export type EntityCollectionResponse<R, M extends Record<string, any> = EntityCollectionMeta> = {
    data: R[],
    meta: M,
};

export type DomainEntityWithID = {
    [key: string]: any,
    id: any
};
export type DomainEntityID<T> = T extends DomainEntityWithID ?
    T['id'] :
    never;

/**
 * Per-call request options, the trailing argument of every api method:
 * `signal` aborts the call, `timeout` (milliseconds) overrides the
 * client's own for this call, `authorizationHeader` sends another credential
 * than the client's own. Absent, the client defaults apply.
 */
export type APIRequestOptions = {
    signal?: AbortSignal,
    timeout?: number,
    authorizationHeader?: string | AuthorizationHeader,
};

/**
 * The read and check options of a client-ownable entity (permission, role,
 * policy): a name key addresses the row no client owns, or with `clientId`
 * the row that client owns.
 */
export type ClientOwnedRequestOptions = APIRequestOptions & {
    /**
     * The owning client's id, or its name when the read names a realm.
     */
    clientId?: string,
};

export interface IEntityAPISlim<
    T extends ObjectLiteral,
    TCreate = Partial<T>,
> {
    getMany(record?: EntityQueryInput<T>, options?: APIRequestOptions) : Promise<EntityCollectionResponse<T>>;
    getOne(
        id: DomainEntityID<T>,
        record?: EntityQueryInput<T>,
        options?: APIRequestOptions,
    ) : Promise<EntityRecordResponse<T>>;
    delete(id: DomainEntityID<T>, options?: APIRequestOptions) : Promise<EntityRecordResponse<T>>;
    create(data: TCreate, options?: APIRequestOptions) : Promise<EntityRecordResponse<T>>;
}

export interface IEntityAPI<
    T extends ObjectLiteral,
    TCreate = Partial<T>,
    TUpdate = Partial<T>,
> extends IEntityAPISlim<T, TCreate> {
    update(id: DomainEntityID<T>, data: TUpdate, options?: APIRequestOptions) : Promise<EntityRecordResponse<T>>;
}

/**
 * Minimal transport surface the domain layer depends on. hapic's
 * Client satisfies it structurally — it is the default implementation,
 * but any object with these methods (a fake, another http library
 * adapter) can take its place.
 */
export type ApiTransport = {
    getBaseURL() : string | undefined,
    get<T = any>(url: string, config?: RequestBaseOptions) : Promise<Response<T>>,
    post<T = any>(url: string, body?: any, config?: RequestBaseOptions) : Promise<Response<T>>,
    put<T = any>(url: string, body?: any, config?: RequestBaseOptions) : Promise<Response<T>>,
    delete<T = any>(url: string, config?: RequestBaseOptions) : Promise<Response<T>>,
};

export type BaseAPIContext = {
    client?: ApiTransport | RequestBaseOptions
};
