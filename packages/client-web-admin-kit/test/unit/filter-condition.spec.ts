/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { eq } from '@rapiq/core';
import { describe, expect, it } from 'vitest';
import { composeFilters } from '../../src/index.ts';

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
