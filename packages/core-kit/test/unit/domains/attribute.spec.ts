/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { describe, expect, it } from 'vitest';
import {
    AttributeValueType,
    decodeAttributeRow,
    decodeAttributeValue,
    encodeAttributeValue,
} from '../../../src/index.ts';

describe('src/domains/attribute', () => {
    it.each([
        ['sales', AttributeValueType.STRING, 'sales'],
        ['true', AttributeValueType.STRING, 'true'],
        ['123', AttributeValueType.STRING, '123'],
        ['', AttributeValueType.STRING, ''],
        [123, AttributeValueType.NUMBER, '123'],
        [-1.5, AttributeValueType.NUMBER, '-1.5'],
        [true, AttributeValueType.BOOLEAN, 'true'],
        [false, AttributeValueType.BOOLEAN, 'false'],
        [null, AttributeValueType.JSON, 'null'],
        [['dev', 'ops'], AttributeValueType.JSON, '["dev","ops"]'],
        [{ a: { b: 1 } }, AttributeValueType.JSON, '{"a":{"b":1}}'],
    ])('should round-trip %j', (input, valueType, value) => {
        const stored = encodeAttributeValue(input);

        expect(stored).toEqual({ valueType, value });
        expect(decodeAttributeValue(stored.valueType, stored.value)).toEqual(input);
    });

    it('should store undefined as null', () => {
        expect(encodeAttributeValue(undefined)).toEqual({ valueType: AttributeValueType.JSON, value: 'null' });
    });

    it('should store a number JSON cannot represent as a string', () => {
        expect(encodeAttributeValue(NaN)).toEqual({ valueType: AttributeValueType.STRING, value: 'NaN' });
    });

    it('should store a bigint and a RegExp as their string form', () => {
        expect(encodeAttributeValue(10n)).toEqual({ valueType: AttributeValueType.STRING, value: '10' });
        expect(encodeAttributeValue({ n: 10n })).toEqual({ valueType: AttributeValueType.JSON, value: '{"n":"10"}' });
        expect(encodeAttributeValue(/a+/)).toEqual({ valueType: AttributeValueType.STRING, value: '/a+/' });
    });

    it('should decode a row in place and leave a row without value alone', () => {
        expect(decodeAttributeRow({ valueType: 'number', value: '1' })).toEqual({ valueType: 'number', value: 1 });
        expect(decodeAttributeRow({ valueType: 'number' })).toEqual({ valueType: 'number' });
    });

    it('should leave an already decoded value alone', () => {
        expect(decodeAttributeValue(AttributeValueType.BOOLEAN, true)).toBe(true);
        expect(decodeAttributeValue(AttributeValueType.JSON, ['a'])).toEqual(['a']);
    });

    it('should store a string holding U+0000 as JSON', () => {
        const stored = encodeAttributeValue('a\0b');

        expect(stored).toEqual({ valueType: AttributeValueType.JSON, value: '"a\\u0000b"' });
        expect(stored.value.includes('\0')).toBe(false);
        expect(decodeAttributeValue(stored.valueType, stored.value)).toEqual('a\0b');
    });

    it('should drop prototype keys from JSON', () => {
        const value = decodeAttributeValue(
            AttributeValueType.JSON,
            '{"__proto__":{"polluted":true},"constructor":{"prototype":{}},"kept":1}',
        ) as Record<string, unknown>;

        expect(Object.keys(value)).toEqual(['kept']);
        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it.each([
        ['"quoted"', 'quoted'],
        ['bare', 'bare'],
        ['true', true],
        ['123', 123],
        ['"123"', '123'],
        ['{"a":1}', { a: 1 }],
        ['null', null],
        ['undefined', null],
    ])('should read the legacy row %j as before', (stored, expected) => {
        expect(decodeAttributeValue(AttributeValueType.LEGACY, stored)).toEqual(expected);
    });

    it('should read a missing value as null', () => {
        expect(decodeAttributeValue(AttributeValueType.STRING, null)).toBeNull();
    });

    it('should read unknown types and unreadable JSON as text', () => {
        expect(decodeAttributeValue('date', '2026-01-01')).toEqual('2026-01-01');
        expect(decodeAttributeValue(AttributeValueType.JSON, '{oops')).toEqual('{oops');
    });
});
