/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isObject } from '@authup/kit';
import type { PermissionPolicyBinding } from '../permission/grant/types.ts';
import { BuiltInPolicyType } from '../policy/built-in/constants.ts';
import type { IdentityPolicyData } from '../policy/built-in/identity/types.ts';
import type { PolicyData } from '../policy/data/module.ts';
import type { AuthZENEvaluationRequest } from './types.ts';

// the keys the request is built from; every other key travels as context
const OWN_KEYS = new Set<string>([
    BuiltInPolicyType.IDENTITY,
    BuiltInPolicyType.PERMISSION_BINDING,
    BuiltInPolicyType.ATTRIBUTES,
]);

export type AuthZENEvaluationRequestBuildOptions = {
    /**
     * The resource type the decision point is told about. Default `record`.
     */
    resource?: string | null,
    /**
     * The fields of the record sent as resource properties: a list, or
     * `true` for the whole record. None by default, since the record may be
     * a write payload carrying a secret.
     */
    properties?: string[] | true | null,
};

/**
 * The AuthZEN evaluation request of an evaluation bag: the identity as
 * subject (never its grants), the permission as action (with the realm and
 * client owning its definition, when either is set), the record as resource
 * with only the fields asked for, and every other data key as context.
 * Undefined when the bag names no identity or no permission.
 */
export function buildAuthZENEvaluationRequest(
    data: PolicyData,
    options: AuthZENEvaluationRequestBuildOptions = {},
) : AuthZENEvaluationRequest | undefined {
    const identity = data.has(BuiltInPolicyType.IDENTITY) ?
        data.get<IdentityPolicyData | null>(BuiltInPolicyType.IDENTITY) :
        null;
    const binding = data.has(BuiltInPolicyType.PERMISSION_BINDING) ?
        data.get<PermissionPolicyBinding | null>(BuiltInPolicyType.PERMISSION_BINDING) :
        null;

    if (!isObject(identity) || !isObject(binding) || typeof binding.permission?.name !== 'string') {
        return undefined;
    }

    const record = data.has(BuiltInPolicyType.ATTRIBUTES) ?
        data.get<Record<string, unknown> | null>(BuiltInPolicyType.ATTRIBUTES) :
        null;

    let properties : Record<string, unknown> = {};

    if (isObject(record)) {
        if (options.properties === true) {
            properties = { ...record };
        } else if (Array.isArray(options.properties)) {
            properties = Object.fromEntries(
                options.properties
                    .filter((name) => Object.hasOwn(record, name))
                    .map((name) => [name, record[name]]),
            );
        }
    }

    const context = Object.fromEntries(
        data.keys()
            .filter((key) => !OWN_KEYS.has(key))
            .map((key) => [key, data.get(key)]),
    );

    const { realmId, clientId } = binding.permission;

    return {
        subject: {
            type: identity.type,
            id: identity.id,
            properties: {
                realmId: identity.realmId ?? null,
                clientId: identity.clientId ?? null,
            },
        },
        action: {
            name: binding.permission.name,
            ...(realmId || clientId ? { properties: { realmId: realmId ?? null, clientId: clientId ?? null } } : {}),
        },
        resource: {
            type: options.resource ?? 'record',
            id: isObject(record) && typeof record.id === 'string' ? record.id : '',
            ...(Object.keys(properties).length > 0 || (options.properties === true && isObject(record)) ?
                { properties } :
                {}),
        },
        ...(Object.keys(context).length > 0 ? { context } : {}),
    };
}
