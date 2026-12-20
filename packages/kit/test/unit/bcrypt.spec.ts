/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { isBCryptHash } from '../../src/index.ts';

const BODY = '4bvWCFXIdgvNE.s2wpCZI.b9po7yC8CiYL3GORJfOcEhs7O.OU.V2';

describe('isBCryptHash', () => {
    it.each(['2a', '2b', '2x', '2y'])('should accept a complete $%s$ hash', (version) => {
        expect(isBCryptHash(`$${version}$10$${BODY}`)).toBe(true);
    });

    it.each([
        '',
        'password',
        '$2b$not-a-hash',
        `$2b$10$${BODY.slice(1)}`,
        `$2b$10$${BODY}x`,
        `$2c$10$${BODY}`,
    ])('should refuse %s', (input) => {
        expect(isBCryptHash(input)).toBe(false);
    });
});
