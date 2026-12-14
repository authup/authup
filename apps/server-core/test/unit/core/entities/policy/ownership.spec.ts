/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { isValidationError } from '@authup/errors';
import {
    assertPolicyReachableByOwner,
    assertPolicyTreeOwner,
} from '../../../../../src/core/entities/policy/ownership.ts';

const OWNER_A = '3f2c1d0e-0000-4000-8000-00000000000a';
const OWNER_B = '3f2c1d0e-0000-4000-8000-00000000000b';

function expectValidationError(fn: () => void, message: string) {
    try {
        fn();
    } catch (error) {
        expect(isValidationError(error)).toBe(true);
        expect((error as Error).message).toBe(message);

        return;
    }

    throw new Error('expected the call to throw');
}

describe('core/entities/policy/ownership', () => {
    describe('assertPolicyReachableByOwner', () => {
        it('passes for an absent policy', () => {
            expect(() => assertPolicyReachableByOwner(undefined, OWNER_A)).not.toThrow();
            expect(() => assertPolicyReachableByOwner(null, null)).not.toThrow();
        });

        it('passes for a clientless policy under any owner', () => {
            expect(() => assertPolicyReachableByOwner({ clientId: null }, OWNER_A)).not.toThrow();
            expect(() => assertPolicyReachableByOwner({ clientId: null }, null)).not.toThrow();
        });

        it('passes for an owned policy under the same owner', () => {
            expect(() => assertPolicyReachableByOwner({ clientId: OWNER_A }, OWNER_A)).not.toThrow();
        });

        it('compares the owner case-insensitively', () => {
            expect(() => assertPolicyReachableByOwner({ clientId: OWNER_A }, OWNER_A.toUpperCase())).not.toThrow();
        });

        it('throws for an owned policy under another owner', () => {
            expectValidationError(
                () => assertPolicyReachableByOwner({ clientId: OWNER_A }, OWNER_B),
                'The policy is owned by another client.',
            );
        });

        it('throws for an owned policy without an owner', () => {
            expectValidationError(
                () => assertPolicyReachableByOwner({ clientId: OWNER_A }, null),
                'The policy is owned by another client.',
            );
        });
    });

    describe('assertPolicyTreeOwner', () => {
        it('passes when both are global', () => {
            expect(() => assertPolicyTreeOwner({ clientId: null }, { clientId: null })).not.toThrow();
        });

        it('passes when both belong to the same client', () => {
            expect(() => assertPolicyTreeOwner({ clientId: OWNER_A }, { clientId: OWNER_A })).not.toThrow();
        });

        it('compares the owner case-insensitively', () => {
            expect(() => assertPolicyTreeOwner({ clientId: OWNER_A }, { clientId: OWNER_A.toUpperCase() })).not.toThrow();
            expect(() => assertPolicyTreeOwner({ clientId: OWNER_A.toUpperCase() }, { clientId: OWNER_A })).not.toThrow();
        });

        it('throws when the parent is owned and the child is global', () => {
            expectValidationError(
                () => assertPolicyTreeOwner({ clientId: OWNER_A }, { clientId: null }),
                'A policy tree has one owner: the parent and the child must belong to the same client.',
            );
        });

        it('throws when the parent is global and the child is owned', () => {
            expectValidationError(
                () => assertPolicyTreeOwner({ clientId: null }, { clientId: OWNER_A }),
                'A policy tree has one owner: the parent and the child must belong to the same client.',
            );
        });

        it('throws when the parent and child belong to different clients', () => {
            expectValidationError(
                () => assertPolicyTreeOwner({ clientId: OWNER_A }, { clientId: OWNER_B }),
                'A policy tree has one owner: the parent and the child must belong to the same client.',
            );
        });
    });
});
