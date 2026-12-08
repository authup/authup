/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { describe, expect, it } from 'vitest';
import {
    ATTRIBUTE_CUSTOM_KEYS_MAX,
    ATTRIBUTE_VALUE_LENGTH_MAX,
    AttributeValueType,
    RoleValidator,
    UserValidator,
    decodeAttributeRow,
    decodeAttributeValue,
    encodeAttributeValue,
    isAttributeKeyValid,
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

    it('should store a string holding an unpaired surrogate as JSON', () => {
        for (const input of ['a\ud800b', 'a\udc00', '\ud800']) {
            const stored = encodeAttributeValue(input);

            expect(stored.valueType).toEqual(AttributeValueType.JSON);
            expect(stored.value.isWellFormed()).toBe(true);
            expect(decodeAttributeValue(stored.valueType, stored.value)).toEqual(input);
        }

        expect(encodeAttributeValue('a\ud83d\ude00b').valueType).toEqual(AttributeValueType.STRING);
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

    it.each([
        'department',
        'app.theme',
        'oidc:sub',
        'x-request-id',
        '2fa',
        'a_b',
    ])('should accept the key %s', (key) => {
        expect(isAttributeKeyValid(key)).toBe(true);
    });

    it.each([
        '',
        '-x',
        'x-',
        ':x',
        'a b',
        'x/y',
        'a..b',
        '.a',
        'a.__proto__',
        'constructor',
        'x'.repeat(256),
    ])('should refuse the key %j', (key) => {
        expect(isAttributeKeyValid(key)).toBe(false);
    });

    it('should accept an attributes map with deletions', async () => {
        const validator = new RoleValidator();
        const output = await validator.run({
            attributes: {
                tier: 1,
                gone: null,
                tags: ['a'],
            },
        }, { group: 'update' });

        expect(output.attributes).toEqual({
            tier: 1,
            gone: null,
            tags: ['a'],
        });
    });

    it('should refuse an invalid key, an oversized value and too many keys', async () => {
        const validator = new RoleValidator();

        await expect(validator.run({ attributes: { 'a b': 1 } }, { group: 'update' })).rejects.toThrow();
        await expect(validator.run({ attributes: { big: 'x'.repeat(ATTRIBUTE_VALUE_LENGTH_MAX) } }, { group: 'update' })).resolves.toBeDefined();
        await expect(validator.run({ attributes: { big: 'x'.repeat(ATTRIBUTE_VALUE_LENGTH_MAX + 1) } }, { group: 'update' })).rejects.toThrow();

        const many = Object.fromEntries(Array.from({ length: ATTRIBUTE_CUSTOM_KEYS_MAX + 1 }, (_, i) => [`k${i}`, i]));

        await expect(validator.run({ attributes: many }, { group: 'update' })).rejects.toThrow();

        // a deletion marker adds no key
        await expect(validator.run({ attributes: { ...many, k0: null } }, { group: 'update' })).resolves.toBeDefined();
    });

    it('should validate the user preferences', async () => {
        const validator = new UserValidator();
        const output = await validator.run({ locale: 'de-DE', colorMode: 'dark' }, { group: 'update' });

        expect(output).toEqual({ locale: 'de-DE', colorMode: 'dark' });

        await expect(validator.run({ locale: 'not a tag' }, { group: 'update' })).rejects.toThrow();

        const invalid : Record<string, unknown> = { colorMode: 'purple' };

        await expect(validator.run(invalid, { group: 'update' })).rejects.toThrow();
    });
});
