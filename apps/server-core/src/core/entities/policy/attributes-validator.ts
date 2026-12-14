/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { PolicyValidators } from '@authup/access';
import type { Policy } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { hasOwnProperty } from '@authup/kit';
import { Container } from 'validup';

/**
 * The keys of a policy body that are the policy's own columns (or its
 * children), never options of its type.
 */
export const POLICY_KEYS = new Set<string>([
    'id',
    'builtIn',
    'type',
    'name',
    'displayName',
    'description',
    'invert',
    'children',
    'parentId',
    'parent',
    'clientId',
    'client',
    'realmId',
    'realm',
    'createdAt',
    'updatedAt',
] satisfies (keyof Policy)[]);

function hasRegexOperator(value: unknown) : boolean {
    if (Array.isArray(value)) {
        return value.some((item) => hasRegexOperator(item));
    }

    if (!value || typeof value !== 'object') {
        return false;
    }

    return Object.entries(value)
        .some(([key, item]) => key === '$regex' || hasRegexOperator(item));
}

/**
 * Keep the options a policy's type declares and nothing else (issue #3669):
 * every other key of the body would be stored as an attribute row.
 * The options are read by the validator the registry holds for the type
 * (the built-ins by default; #3676 feeds custom types into it).
 */
export class PolicyAttributesValidator extends Container<Record<string, any>> {
    protected validators: Readonly<PolicyValidators>;

    constructor(validators: Readonly<PolicyValidators>) {
        super();

        this.validators = validators;
    }

    has(type: unknown) : boolean {
        return typeof type === 'string' && hasOwnProperty(this.validators, type);
    }

    override async run(
        data: Record<string, any>,
        options: { group?: string } = {},
    ) : Promise<Record<string, any>> {
        if (!this.has(data.type)) {
            const options = Object.keys(data).filter((key) => !POLICY_KEYS.has(key));

            if (options.length > 0) {
                throw new ValidationError(
                    `No validator is registered for policy type \`${String(data.type)}\`, so it accepts no options (${options.join(', ')}).`,
                );
            }

            return {};
        }

        // a composite's children are policies of their own, not options: the
        // service validates each one with its own type's validator
        const output = await this.validators[data.type].run(
            data,
            {
                ...(options.group ? { group: options.group } : {}),
                ...(data.type === BuiltInPolicyType.COMPOSITE ? { pathsToExclude: ['children'] } : {}),
            },
        );

        // a pattern runs synchronously against caller-supplied values on the
        // shared event loop, so the server does not store one
        if (
            data.type === BuiltInPolicyType.ATTRIBUTES &&
            hasRegexOperator(output.query)
        ) {
            throw new ValidationError('The query of an attributes policy must not use the $regex operator.');
        }

        // an omitted option comes back as undefined and would be stored as 'undefined'
        return Object.fromEntries(
            Object.entries(output).filter(([, value]) => typeof value !== 'undefined'),
        );
    }
}
