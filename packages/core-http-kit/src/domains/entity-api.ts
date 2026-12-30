/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import { EntityAPISlim } from './entity-api-slim.ts';
import { updateEntity } from './entity-request.ts';
import type { APIRequestOptions, EntityRecordResponse, IEntityAPI } from './types-base.ts';

export abstract class EntityAPI<
    T extends ObjectLiteral & { id: string },
    TCreate extends ObjectLiteral = Partial<T>,
    TUpdate extends ObjectLiteral = Partial<T>,
> extends EntityAPISlim<T, TCreate> implements IEntityAPI<T, TCreate, TUpdate> {
    update(id: T['id'], data: TUpdate, options?: APIRequestOptions): Promise<EntityRecordResponse<T>> {
        return updateEntity(this.client, this.path, id, data, options);
    }
}
