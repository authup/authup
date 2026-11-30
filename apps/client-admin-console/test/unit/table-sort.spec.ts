/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { parseTableSort, serializeTableSort, withSortableColumns } from '../../src/composables/table-sort.ts';

describe('src/composables/table-sort.ts', () => {
    const allowed = ['name', 'createdAt', 'updatedAt'];

    it('should read directions and keep the order of the keys', () => {
        expect(parseTableSort('-createdAt,name', allowed)).toEqual([
            { key: 'createdAt', direction: 'desc' },
            { key: 'name', direction: 'asc' },
        ]);
    });

    it('should drop keys the schema does not allow and repeated keys', () => {
        expect(parseTableSort('password,name,-name,,-updatedAt', allowed)).toEqual([
            { key: 'name', direction: 'asc' },
            { key: 'updatedAt', direction: 'desc' },
        ]);
    });

    it('should read an empty value as no order', () => {
        expect(parseTableSort('', allowed)).toEqual([]);
    });

    it('should write what it reads', () => {
        const value = '-updatedAt,name';

        expect(serializeTableSort(parseTableSort(value, allowed))).toEqual(value);
    });

    it('should mark only the allowed columns sortable', () => {
        const columns = withSortableColumns([
            { key: 'name', label: 'Name' },
            { key: 'path', label: 'Path' },
        ], allowed);

        expect(columns.map((column) => column.sortable ?? false)).toEqual([true, false]);
    });
});
