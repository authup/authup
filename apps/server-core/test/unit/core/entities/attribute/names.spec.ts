/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidationError } from '@authup/errors';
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

    it('should keep a deep but ordinary record', () => {
        let value: Record<string, any> = { v: 1 };

        for (let i = 0; i < 20; i++) {
            value = { [`level${i}`]: value };
        }

        expect(buildSelfWriteAttributeNames({ attributes: { 'app.theme.dark': value } })).toHaveLength(25);
    });

    it('should refuse a path of too many segments before naming its prefixes', () => {
        const started = Date.now();

        expect(() => buildSelfWriteAttributeNames({ attributes: { ['.'.repeat(4000)]: 1 } }))
            .toThrow(ValidationError);
        expect(Date.now() - started).toBeLessThan(500);
    });

    it('should refuse a record whose names would grow past the budget', () => {
        const segment = 'x'.repeat(200);
        const key = Array.from({ length: 20 }, () => segment).join('.');
        const attributes = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`${i}.${key}`, 1]));

        const started = Date.now();

        expect(() => buildSelfWriteAttributeNames({ attributes }))
            .toThrow(ValidationError);
        expect(Date.now() - started).toBeLessThan(500);
    });
});
