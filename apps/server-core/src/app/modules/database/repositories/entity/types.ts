/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeStore } from '../attribute/store.ts';
import type { EntityTarget, ObjectLiteral } from 'typeorm';
import type { IRealmRepository } from '../../../../../core/index.ts';

export type EntityRepositoryAdapterOptions = {
    /**
     * The query builder alias every statement of the adapter uses.
     */
    alias: string,
    /**
     * The entity class, for join column and uniqueness checks.
     */
    target: EntityTarget<ObjectLiteral>,
    /**
     * Human readable name, used in the conflict error a duplicate key
     * raises on save (`The <entity> already exists.`).
     */
    entity: string,
    /**
     * Resolves a realm key (id or name) for name lookups. Without it the
     * entity has no name: `findOneByName` answers null and
     * `findOneByIdOrName` is a lookup by id.
     */
    realmRepository?: IRealmRepository,
    /**
     * The column a name lookup compares against.
     *
     * default: 'name'
     */
    nameColumn?: string,
    /**
     * Lock the row a single-row read returns (`FOR UPDATE`). Set on the
     * instance a transaction hands its callback.
     */
    lockRows?: boolean,
    /**
     * The side table of the entity's attribute rows: internal properties
     * served as top-level fields, custom attributes as the `attributes`
     * key-value relation. A query read loads what the query requests, a
     * read by id or name loads all of it, and `create` / `save` carry and
     * write it.
     */
    attributes?: AttributeStore,
};
