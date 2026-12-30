/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { EntityQueryInput } from '../helpers/index.ts';
import { BaseAPI } from './base.ts';
import {
    createEntity,
    deleteEntity,
    getEntity,
    getEntityCollection,
    getEntitySchema,
} from './entity-request.ts';
import type { EntitySchemaResponse, IEntitySchemaAPI } from './stats/index.ts';
import type {
    APIRequestOptions,
    BaseAPIContext,
    EntityCollectionResponse,
    EntityRecordResponse,
    IEntityAPISlim,
} from './types-base.ts';

/**
 * An entity that is created and deleted, never updated.
 */
export abstract class EntityAPISlim<
    T extends ObjectLiteral & { id: string },
    TCreate extends ObjectLiteral = Partial<T>,
> extends BaseAPI implements IEntityAPISlim<T, TCreate>, IEntitySchemaAPI {
    /**
     * The collection path, such as `client-roles`.
     */
    protected readonly path: string;

    constructor(path: string, context?: BaseAPIContext) {
        super(context);
        this.path = path;
    }

    getSchema(options?: APIRequestOptions): Promise<EntitySchemaResponse> {
        return getEntitySchema(this.client, this.path, options);
    }

    getMany(record?: EntityQueryInput<T>, options?: APIRequestOptions): Promise<EntityCollectionResponse<T>> {
        return getEntityCollection(this.client, this.path, record, options);
    }

    getOne(id: T['id'], record?: EntityQueryInput<T>, options?: APIRequestOptions): Promise<EntityRecordResponse<T>> {
        return getEntity(this.client, this.path, id, record, options);
    }

    create(data: TCreate, options?: APIRequestOptions): Promise<EntityRecordResponse<T>> {
        return createEntity(this.client, this.path, data, options);
    }

    delete(id: T['id'], options?: APIRequestOptions): Promise<EntityRecordResponse<T>> {
        return deleteEntity(this.client, this.path, id, options);
    }
}
