/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    DataSource,
    EntityManager,
    EntityMetadata,
    EntityTarget,
    ObjectLiteral,
} from 'typeorm';
import { EntitySubscriber } from '../../../../../adapters/database/subscriber/index.ts';
import { resolveSweepBatchSize } from '../helpers.ts';
import type { EntityDependent, EntityDependentsRemoveOptions } from './types.ts';

/**
 * Dependent rows removed (and committed) per statement batch.
 */
export const ENTITY_DEPENDENTS_REMOVE_CHUNK_SIZE = 500;

const ALIAS = 'dependent';

const cache = new WeakMap<DataSource, Map<EntityMetadata, EntityDependent[]>>();

function readAuditedTargets(dataSource: DataSource) : Set<unknown> {
    const output = new Set<unknown>();

    for (const subscriber of dataSource.subscribers) {
        if (subscriber instanceof EntitySubscriber) {
            output.add(subscriber.listenTo());
        }
    }

    return output;
}

/**
 * The rows that `ON DELETE CASCADE` would remove along with a row of
 * `metadata`, restricted to entities whose removal is observed by a
 * subscriber, directly or through a dependent of their own. The rest
 * (session tokens, event references, ...) stays with the database cascade.
 * A self reference (policy and path trees) is left to its adapter.
 */
function resolveDependents(dataSource: DataSource, metadata: EntityMetadata) : EntityDependent[] {
    let byMetadata = cache.get(dataSource);

    if (!byMetadata) {
        const audited = readAuditedTargets(dataSource);
        const direct = new Map<EntityMetadata, EntityDependent[]>();

        for (const candidate of dataSource.entityMetadatas) {
            for (const relation of candidate.manyToOneRelations) {
                const parent = relation.inverseEntityMetadata;

                if (
                    parent === candidate ||
                    relation.onDelete !== 'CASCADE' ||
                    relation.joinColumns.length !== 1
                ) {
                    continue;
                }

                const items = direct.get(parent) || [];

                items.push({
                    metadata: candidate,
                    columnName: relation.joinColumns[0].databaseName,
                });
                direct.set(parent, items);
            }
        }

        const observed = new Map<EntityMetadata, boolean>();
        const isObserved = (entity: EntityMetadata, path: Set<EntityMetadata>) : boolean => {
            const known = observed.get(entity);

            if (typeof known !== 'undefined') {
                return known;
            }

            if (path.has(entity)) {
                return false;
            }

            path.add(entity);

            const result = audited.has(entity.target) ||
                (direct.get(entity) || []).some((dependent) => isObserved(dependent.metadata, path));

            path.delete(entity);
            observed.set(entity, result);

            return result;
        };

        byMetadata = new Map();

        for (const [parent, items] of direct) {
            byMetadata.set(parent, items.filter((item) => isObserved(item.metadata, new Set())));
        }

        cache.set(dataSource, byMetadata);
    }

    return byMetadata.get(metadata) || [];
}

async function removeDependentsOf(
    manager: EntityManager,
    metadata: EntityMetadata,
    id: string,
    chunkSize: number,
) : Promise<void> {
    const dependents = resolveDependents(manager.connection, metadata);

    for (const dependent of dependents) {
        const repository = manager.getRepository<ObjectLiteral>(dependent.metadata.target);
        const hasDependents = resolveDependents(manager.connection, dependent.metadata).length > 0;

        for (;;) {
            const qb = repository.createQueryBuilder(ALIAS);

            const rows = await qb
                .where(`${qb.escape(ALIAS)}.${qb.escape(dependent.columnName)} = :id`, { id })
                .orderBy(`${ALIAS}.id`, 'ASC')
                .take(chunkSize)
                .getMany();

            if (rows.length === 0) {
                break;
            }

            if (hasDependents) {
                for (const row of rows) {
                    await removeDependentsOf(manager, dependent.metadata, row.id, chunkSize);
                }
            }

            // one remove() is one transaction, unless the manager already
            // runs in one: the chunk then rides it (no second connection)
            await repository.remove(rows);

            if (rows.length < chunkSize) {
                break;
            }
        }
    }
}

/**
 * Remove, through typeorm, every row a database cascade would remove with
 * the row `id` of `target`, so each removal fires its subscriber (audit
 * event and realtime message). Rows go in chunks, each committed on its
 * own: a failure leaves the parent with fewer dependents, every removed one
 * recorded, and repeating the delete finishes the job. The caller removes
 * the parent last.
 */
export async function removeEntityDependents(
    manager: EntityManager,
    target: EntityTarget<ObjectLiteral>,
    id: string,
    options: EntityDependentsRemoveOptions = {},
) : Promise<void> {
    const chunkSize = resolveSweepBatchSize(options.chunkSize, ENTITY_DEPENDENTS_REMOVE_CHUNK_SIZE);

    await removeDependentsOf(manager, manager.connection.getMetadata(target), id, chunkSize);
}
