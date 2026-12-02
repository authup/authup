/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RealmScopeValue } from '@authup/core-kit';

/** The binding a new permission junction is created with. */
export type PermissionPolicyBindingPayload = {
    realmScope?: RealmScopeValue,
    policyId?: string,
};

/**
 * Creates the junction in place of the control, e.g. through an assignment
 * dialog that tracks the outcome. Resolves `true` once it exists.
 */
export type PermissionPolicyBindingSubmit = (payload: PermissionPolicyBindingPayload) => Promise<boolean>;
