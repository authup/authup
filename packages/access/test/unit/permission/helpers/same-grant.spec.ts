/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import type { PermissionPolicyBinding } from '../../../../src/index.ts';
import { BuiltInPolicyType, RealmScope, isSameGrant } from '../../../../src/index.ts';

describe('src/permission/helpers/same-grant', () => {
    const base: PermissionPolicyBinding = { permission: { name: 'user_read' }, realmScope: RealmScope.OWN };

    it('is true for equal bindings', () => {
        expect(isSameGrant(base, { ...base })).toBe(true);
    });

    it('is false for a different permission name', () => {
        expect(isSameGrant(base, { permission: { name: 'user_update' }, realmScope: RealmScope.OWN })).toBe(false);
    });

    it('is false for a different realm reach', () => {
        expect(isSameGrant(base, { ...base, realmScope: RealmScope.ANY })).toBe(false);
    });

    it('is false for a different policy', () => {
        const withPolicy: PermissionPolicyBinding = {
            ...base,
            policies: [{ type: BuiltInPolicyType.IDENTITY }],
        };

        expect(isSameGrant(base, withPolicy)).toBe(false);
    });

    it('is true for a binding and its aggregated equivalent', () => {
        const equivalent: PermissionPolicyBinding = { permission: { name: 'user_read' } };

        expect(isSameGrant(base, equivalent)).toBe(true);
    });
});
