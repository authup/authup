/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    EntityManager,
    EntityMetadata,
    ObjectLiteral,
    TreeRepository,
} from 'typeorm';

/**
 * Re-link a node's closure rows after its parent changed: typeorm writes
 * them on insert only.
 */
export async function updateClosureTable<T extends ObjectLiteral>(
    repository: TreeRepository<T>,
    entity: T,
    manager?: EntityManager,
) {
    const { metadata } = repository;
    const primaryKeyValue = metadata.primaryColumns[0].getEntityValue(entity);

    if (!primaryKeyValue) {
        return;
    }

    const closureTable = metadata.closureJunctionTable;

    if (!closureTable) {
        return;
    }

    if (manager) {
        await executeClosureTableUpdate(metadata, entity, manager);
    } else {
        await repository.manager.connection.transaction(async (manager) => {
            await executeClosureTableUpdate(metadata, entity, manager);
        });
    }
}

async function executeClosureTableUpdate<T extends ObjectLiteral>(
    metadata: EntityMetadata,
    entity: T,
    manager: EntityManager,
) {
    const primaryKeyValue = metadata.primaryColumns[0].getEntityValue(entity);

    const { tableName } = metadata.closureJunctionTable;
    const ancestorColumn = metadata.closureJunctionTable.ancestorColumns[0];
    const descendantColumn = metadata.closureJunctionTable.descendantColumns[0];

    const param = (index: number) => manager.connection.driver.createParameter(`p${index}`, index);

    // 1. Get All ancestors of current entity
    const ancestors = await manager.query<Record<string, any>[]>(
        `SELECT *
             FROM ${tableName}
             WHERE ${ancestorColumn.databasePath} != ${descendantColumn.databasePath} AND
                   ${descendantColumn.databasePath} = ${param(0)} AND
                   ${ancestorColumn.databasePath} != ${param(1)}`,
        [primaryKeyValue, primaryKeyValue],
    );

    if (!metadata.treeParentRelation) {
        return;
    }

    const parentId = metadata.treeParentRelation.joinColumns[0].getEntityValue(entity);

    let ancestorIds : string[];

    if (parentId) {
        ancestorIds = [
            parentId,
            ...ancestors
                .filter((ancestor) => ancestor[ancestorColumn.databasePath] !== parentId)
                .map((ancestor) => ancestor[ancestorColumn.databasePath]),
        ];
    } else {
        ancestorIds = ancestors.map((ancestor) => ancestor[ancestorColumn.databasePath]);
    }

    if (ancestorIds.length === 0) {
        return;
    }

    // 2. Get All descendants of current entity.
    const descendants = await manager.query<Record<string, any>[]>(
        `SELECT *
                 FROM ${tableName}
                 WHERE ${ancestorColumn.databasePath} != ${descendantColumn.databasePath} AND
                       ${ancestorColumn.databasePath} = ${param(0)} AND
                       ${descendantColumn.databasePath} != ${param(1)}`,
        [primaryKeyValue, primaryKeyValue],
    );

    if (parentId) {
        // 3. get all descendant
        const descendantIds = descendants
            .map((descendant) => descendant[descendantColumn.databasePath]);

        if (descendantIds.length > 0) {
            // 4. get all ancestors of each descendant
            const placeholders = descendantIds.map((_, i) => param(i + 1)).join(',');
            const ancestorsOfDescendants = await manager.query<Record<string, any>[]>(
                `SELECT *
                     FROM ${tableName}
                     WHERE
                         ${ancestorColumn.databasePath} != ${param(0)} AND
                         ${ancestorColumn.databasePath} != ${descendantColumn.databasePath} AND
                         ${descendantColumn.databasePath} IN (${placeholders})`,
                [primaryKeyValue, ...descendantIds],
            );

            const acc = ancestorsOfDescendants.reduce((acc, curr) => {
                if (!acc[curr[descendantColumn.databasePath]]) {
                    acc[curr[descendantColumn.databasePath]] = [];
                }

                acc[curr[descendantColumn.databasePath]].push(curr[ancestorColumn.databasePath]);

                return acc;
            }, {} as Record<string, string[]>);

            // 5. Check if for each child a relation exists with each ancestor (create if not exist)
            for (const descendant of descendantIds) {
                const ancestorsOfDescendent = acc[descendant] ?? [];

                for (const ancestorId of ancestorIds) {
                    const index = ancestorsOfDescendent.indexOf(ancestorId);

                    if (index === -1) {
                        await manager.query(
                            `INSERT INTO ${tableName}
                                (${ancestorColumn.databasePath}, ${descendantColumn.databasePath})
                                VALUES (${param(0)}, ${param(1)})`,
                            [ancestorId, descendant],
                        );
                    }
                }
            }
        }
    } else {
        const descendantIds = [
            primaryKeyValue,
            ...descendants.map((descendant) => descendant[descendantColumn.databasePath]),
        ];

        for (const ancestorId of ancestorIds) {
            for (const descendantId of descendantIds) {
                await manager.query(
                    `DELETE FROM ${tableName}
                        WHERE ${ancestorColumn.databasePath} = ${param(0)}
                          AND ${descendantColumn.databasePath} = ${param(1)}`,
                    [ancestorId, descendantId],
                );
            }
        }
    }
}
