/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { collectAttributesPolicyQueryKeys } from '../../../src/index.ts';

describe('collectAttributesPolicyQueryKeys', () => {
    it('should list the field keys, logical operators walked', () => {
        expect(collectAttributesPolicyQueryKeys({
            name: 'admin',
            realmId: { $ne: null },
            $or: [{ active: true }, { $and: [{ 'attributes.team': 'ops' }] }],
            $nor: [{ locale: 'de' }],
            $not: { pathId: null },
        })).toEqual(['name', 'realmId', 'active', 'attributes.team', 'locale', 'pathId']);
    });

    it('should not list the keys of an array element', () => {
        expect(collectAttributesPolicyQueryKeys({ tags: { $elemMatch: { label: 'x' } } })).toEqual(['tags']);
    });

    it('should list the dotted path below a nested object without operators', () => {
        expect(collectAttributesPolicyQueryKeys({
            attributes: { team: 'ops', meta: { level: 2 } },
            realmId: { $in: ['a'] },
            parent: {},
        })).toEqual(['attributes.team', 'attributes.meta.level', 'realmId', 'parent']);
    });

    it('should list no key for a query that is not an object', () => {
        expect(collectAttributesPolicyQueryKeys(null)).toEqual([]);
        expect(collectAttributesPolicyQueryKeys([{ name: 'x' }])).toEqual([]);
    });
});
