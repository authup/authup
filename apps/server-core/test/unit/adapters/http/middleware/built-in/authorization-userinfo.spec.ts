/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { isUserinfoPath } from '../../../../../../src/adapters/http/middleware/built-in/authorization/userinfo.ts';

describe('adapters/http/middleware/authorization/userinfo', () => {
    it.each([
        '/userinfo',
        '/userinfo/',
        '/userinfo///',
    ])('accepts %s', (path) => {
        expect(isUserinfoPath(path)).toBe(true);
    });

    it.each([
        '/userinfox',
        '/x/userinfo',
        '/userinfo/x',
        '/',
        '',
    ])('refuses "%s"', (path) => {
        expect(isUserinfoPath(path)).toBe(false);
    });

    it('answers a long run of slashes in linear time', () => {
        const path = `${'/'.repeat(100_000)}x`;

        const startedAt = performance.now();
        const outcome = isUserinfoPath(path);
        const elapsed = performance.now() - startedAt;

        expect(outcome).toBe(false);
        expect(elapsed).toBeLessThan(50);
    });
});
