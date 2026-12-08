/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AttributeValueType, decodeAttributeValue } from '@authup/core-kit';
import type { DataSource } from 'typeorm';
import { encodeAttributeColumns } from '../../../../../adapters/database/helpers/index.ts';
import type { AttributeStore } from './store.ts';
import {
    IDENTITY_PROVIDER_ATTRIBUTE_STORE,
    POLICY_ATTRIBUTE_STORE,
    ROLE_ATTRIBUTE_STORE,
    USER_ATTRIBUTE_STORE,
} from './store.ts';

const LEGACY_ATTRIBUTE_CHUNK_SIZE = 500;

type LegacyAttributeRow = {
    id: string,
    value: string,
};

/**
 * Type every attribute row an older release wrote (`value_type` legacy),
 * so a filter finds it: the row is decoded the way it was always read and
 * written back in its typed form with its `value_hash`, which only node
 * computes. A secret is never hashed, so it stays as it is; a row with no
 * value has nothing to match.
 *
 * Each row is updated on its own and only while it is still legacy and
 * holds the value read, so a write racing the pass is never overwritten,
 * not even one of an older replica during a rolling upgrade (it writes
 * legacy rows), and a second replica running it converts nothing twice. No subscriber runs: the value reads as before,
 * so there is no change to publish or audit.
 *
 * @return the number of rows converted
 */
export async function convertLegacyAttributes(
    dataSource: DataSource,
    stores: AttributeStore[] = [
        USER_ATTRIBUTE_STORE,
        ROLE_ATTRIBUTE_STORE,
        POLICY_ATTRIBUTE_STORE,
        IDENTITY_PROVIDER_ATTRIBUTE_STORE,
    ],
) : Promise<number> {
    let count = 0;

    for (const store of stores) {
        const repository = dataSource.getRepository(store.target);

        let lastId : string | undefined;

        while (true) {
            const query = repository.createQueryBuilder('row')
                .select(['row.id', 'row.value'])
                .where('row.valueType = :valueType', { valueType: AttributeValueType.LEGACY })
                .andWhere('row.value IS NOT NULL')
                .orderBy('row.id', 'ASC')
                .limit(LEGACY_ATTRIBUTE_CHUNK_SIZE);

            if (store.unhashed && store.unhashed.length > 0) {
                query.andWhere('row.name NOT IN (:...unhashed)', { unhashed: store.unhashed });
            }

            if (lastId) {
                query.andWhere('row.id > :lastId', { lastId });
            }

            const rows = await query.getMany() as LegacyAttributeRow[];

            for (const row of rows) {
                const {
                    value,
                    valueType,
                    valueHash,
                } = encodeAttributeColumns(
                    decodeAttributeValue(AttributeValueType.LEGACY, row.value),
                );

                const result = await repository.createQueryBuilder()
                    .update()
                    .set({
                        value,
                        valueType,
                        valueHash,
                    })
                    .where({
                        id: row.id,
                        valueType: AttributeValueType.LEGACY,
                        value: row.value,
                    })
                    .callListeners(false)
                    .execute();

                count += result.affected ?? 0;
            }

            if (rows.length < LEGACY_ATTRIBUTE_CHUNK_SIZE) {
                break;
            }

            lastId = rows[rows.length - 1].id;
        }
    }

    return count;
}
