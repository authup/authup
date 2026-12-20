/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeNamesPolicyValue } from './attribute-names/index.ts';
import type { AttributesPolicyValue } from './attributes/index.ts';
import type { ClientMatchPolicyValue } from './client-match/index.ts';
import type { BuiltInPolicyType } from './constants.ts';
import type { DatePolicyValue } from './date/index.ts';
import type { CompositePolicyValue } from './composite/index.ts';
import type { IdentityPolicyValue } from './identity/index.ts';
import type { PermissionBindingPolicyValue } from './permission-binding/index.ts';
import type { RealmMatchPolicyValue } from './realm-match/index.ts';
import type { TimePolicyValue } from './time/index.ts';

type BuiltInPolicyTypeMapRaw<T extends Record<string, any> = Record<string, any>> = {
    [BuiltInPolicyType.ATTRIBUTES]: AttributesPolicyValue<T>,
    [BuiltInPolicyType.ATTRIBUTE_NAMES]: AttributeNamesPolicyValue,
    [BuiltInPolicyType.DATE]: DatePolicyValue,
    [BuiltInPolicyType.COMPOSITE]: CompositePolicyValue,
    [BuiltInPolicyType.TIME]: TimePolicyValue,
    [BuiltInPolicyType.IDENTITY]: IdentityPolicyValue,
    [BuiltInPolicyType.PERMISSION_BINDING]: PermissionBindingPolicyValue,
    [BuiltInPolicyType.REALM_MATCH]: RealmMatchPolicyValue,
    [BuiltInPolicyType.CLIENT_MATCH]: ClientMatchPolicyValue
};

export type BuiltInPolicyTypeMap<T extends Record<string, any> = Record<string, any>> = {
    [K in keyof BuiltInPolicyTypeMapRaw<T> as `${K}`]: BuiltInPolicyTypeMapRaw<T>[K];
};

export type BuiltInPolicies<T extends Record<string, any> = Record<string, any>> = {
    [K in keyof BuiltInPolicyTypeMap<T>]: BuiltInPolicyTypeMap<T>[K] & {
        type: K
    }
}[keyof BuiltInPolicyTypeMap];
