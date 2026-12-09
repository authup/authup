/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isUnauthorizedError } from '@authup/errors';
import { describe, expect, it } from 'vitest';
import { assertRequestIdentity, setRequestIdentity, useRequestIdentity } from '../../src/index.ts';

const identity = {
    type: 'user', 
    id: 'user-1', 
    realmId: 'realm-1', 
};

describe('request identity', () => {
    it('round-trips an identity', () => {
        const request = new Request('http://localhost/');

        expect(useRequestIdentity(request)).toBeUndefined();
        setRequestIdentity(request, identity);
        expect(useRequestIdentity(request)).toBe(identity);

        setRequestIdentity(request, undefined);
        expect(useRequestIdentity(request)).toBeUndefined();
    });

    it('does not share between requests', () => {
        const a = new Request('http://localhost/');
        const b = new Request('http://localhost/');

        setRequestIdentity(a, identity);
        expect(useRequestIdentity(b)).toBeUndefined();
    });

    it('asserts the identity', () => {
        const request = new Request('http://localhost/');

        let error: unknown;

        try {
            assertRequestIdentity(request);
        } catch (e) {
            error = e;
        }

        expect(isUnauthorizedError(error)).toBe(true);

        setRequestIdentity(request, identity);
        expect(assertRequestIdentity(request)).toBe(identity);
    });
});
