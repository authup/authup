/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import { ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT, ATTRIBUTE_VALUE_LENGTH_MAX } from 'repoly';
import { describe, expect, it } from 'vitest';
import { RoleValidator, UserValidator } from '../../../src/index.ts';

describe('src/domains/attribute', () => {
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

        const many = Object.fromEntries(Array.from({ length: ATTRIBUTE_CUSTOM_KEYS_MAX_DEFAULT + 1 }, (_, i) => [`k${i}`, i]));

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
