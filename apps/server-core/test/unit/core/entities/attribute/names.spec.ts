/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { buildSelfWriteAttributeNames } from '../../../../../src/core/entities/attribute/index.ts';

describe('core/entities/attribute/names', () => {
    it('should name a scalar by its path and every prefix', () => {
        expect(buildSelfWriteAttributeNames({ attributes: { tier: 'gold' } }).sort())
            .toEqual(['attributes', 'attributes.tier']);
    });

    it('should name every prefix of a nested value', () => {
        expect(buildSelfWriteAttributeNames({ attributes: { tier: { level: { v: 1 } } } }).sort())
            .toEqual(['attributes', 'attributes.tier', 'attributes.tier.level', 'attributes.tier.level.v']);
    });

    it('should name an empty object and an array by their own path', () => {
        expect(buildSelfWriteAttributeNames({ attributes: { tier: {}, tags: [] } }).sort())
            .toEqual(['attributes', 'attributes.tags', 'attributes.tier']);
    });

    it('should name every dotted segment prefix of a key like a nested object', () => {
        expect(buildSelfWriteAttributeNames({ attributes: { 'app.theme': 'dark' } }).sort())
            .toEqual(['attributes', 'attributes.app', 'attributes.app.theme']);
    });

    it('should name each path once', () => {
        expect(buildSelfWriteAttributeNames({ attributes: { a: { b: 1, c: 2 } }, locale: 'de' }).sort())
            .toEqual(['attributes', 'attributes.a', 'attributes.a.b', 'attributes.a.c', 'locale']);
    });
});
