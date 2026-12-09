/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isUnauthorizedError } from '@authup/errors';
import { describe, expect, it } from 'vitest';
import { assertIdentity } from '../../src/index.ts';

describe('assertIdentity', () => {
    it('returns the identity', () => {
        const identity = {
            type: 'user', 
            id: 'user-1', 
            realmId: 'realm-1', 
        };

        expect(assertIdentity(identity)).toBe(identity);
    });

    it('throws unauthorized without one', () => {
        let error: unknown;

        try {
            assertIdentity(undefined);
        } catch (e) {
            error = e;
        }

        expect(isUnauthorizedError(error)).toBe(true);
    });
});
