/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { Filter, eq } from '@rapiq/core';
import { describe, expect, it } from 'vitest';
import {
    buildFilterValueCondition,
    composeFilters,
    readFilterValues,
    writeFilterValues,
} from '../../src/index.ts';

describe('composeFilters', () => {
    it('should send no filter for an empty base and no condition', () => {
        expect(composeFilters({}, [undefined, undefined])).toBeUndefined();
        expect(composeFilters(undefined, [undefined])).toBeUndefined();
    });

    it('should send the one condition alone over an empty base', () => {
        const condition = eq('name', 'admin');

        expect(composeFilters({}, [undefined, condition])).toBe(condition);
    });

    it('should send the base unchanged without a condition', () => {
        const base = { realmId: 'r1' };

        expect(composeFilters(base, [undefined])).toBe(base);
    });
});

describe('buildFilterValueCondition', () => {
    it.each([
        ['identity', 'eq', 'identity'],
        ['identity,entity', 'in', ['identity', 'entity']],
        ['!entity', 'ne', 'entity'],
        ['!identity,entity', 'nin', ['identity', 'entity']],
    ])('should read %j as %s', (value, operator, expected) => {
        expect(buildFilterValueCondition('scope', value)).toEqual(new Filter(operator, 'scope', expected));
    });

    it('should read no value and a value that decodes to nothing as no condition', () => {
        expect(buildFilterValueCondition('scope', '')).toBeUndefined();
        expect(buildFilterValueCondition('scope', '!')).toBeUndefined();
    });
});

describe('readFilterValues / writeFilterValues', () => {
    it('should read a plain value and a comma list as the selection', () => {
        expect(readFilterValues('')).toEqual([]);
        expect(readFilterValues('identity')).toEqual(['identity']);
        expect(readFilterValues('identity,entity')).toEqual(['identity', 'entity']);
    });

    it('should select nothing for a value that is not a plain list', () => {
        expect(readFilterValues('!entity')).toEqual([]);
        expect(readFilterValues('~ent')).toEqual([]);
    });

    it('should write a selection as a comma list, none as empty', () => {
        expect(writeFilterValues(['identity', 'entity'])).toEqual('identity,entity');
        expect(writeFilterValues([])).toEqual('');
    });
});
