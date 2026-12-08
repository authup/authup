/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { AttributeKind } from '@authup/core-kit';
import type { EntityType } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import { defineKeyResolvers } from '@rapiq/core';
import { applyQuery, keyRowsResolver } from '@rapiq/adapter-memory';
import type { ApplyOutput } from '@rapiq/adapter-memory';
import { encodeAttributeColumns } from '../../../../src/adapters/database/helpers/index.ts';
import type { AttributeStoreRow } from '../../../../src/app/modules/database/repositories/attribute/types.ts';
import type { AttributeStore } from '../../../../src/app/modules/database/repositories/attribute/store.ts';
import { buildAttributeKeySources } from '../../../../src/app/modules/database/repositories/attribute/store.ts';
import { schemaRegistry } from '../../../../src/core/query/index.ts';

type StoredAttributeRow = AttributeStoreRow & Record<string, unknown>;

/**
 * An attribute row as the store writes it: canonical text, value type and
 * value hash (`encodeAttributeColumns`), never the decoded value.
 */
export function createAttributeRow(
    store: AttributeStore,
    ownerId: string,
    name: string,
    value: unknown,
    kind: `${AttributeKind}` = AttributeKind.CUSTOM,
) : StoredAttributeRow {
    return {
        id: randomUUID(),
        [store.foreignKey]: ownerId,
        name,
        kind,
        realmId: null,
        ...encodeAttributeColumns(value),
    };
}

/**
 * Replay a query the service handed its repository over in-memory records
 * and attribute rows, the rows served through the production store's own
 * key sources (kind restriction, decoding, operand encoding).
 */
export function replayWithAttributeRows<T extends Record<string, any>>(
    query: IQuery,
    records: T[],
    options: {
        schema: `${EntityType}`,
        store: AttributeStore,
        rows: StoredAttributeRow[],
    },
) : ApplyOutput<T> {
    const resolvers = buildAttributeKeySources(options.store).map((source) => keyRowsResolver({
        ...source,
        rows: options.rows,
        foreignKey: options.store.foreignKey,
    }));

    return applyQuery(query, records, {
        schema: options.schema,
        registry: schemaRegistry,
        keyResolvers: defineKeyResolvers({ [options.schema]: resolvers }),
    }) as ApplyOutput<T>;
}
