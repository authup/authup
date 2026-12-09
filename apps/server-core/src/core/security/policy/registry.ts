/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyEvaluators, PolicyTypeDefinition, PolicyValidators } from '@authup/access';
import { BuiltInPolicyType, PolicyDefaultTypes, buildPolicyTypeRegistries } from '@authup/access';
import type { IPolicyTypeRegistry } from './types.ts';

/**
 * The policy types of one process: the built-in ones plus those the
 * deployment registers. Every engine, the policy write path and the catalog
 * projection read from it, so a type is evaluable, writable and projectable
 * together or not at all.
 */
export class PolicyTypeRegistry implements IPolicyTypeRegistry {
    readonly validators: Readonly<PolicyValidators>;

    readonly evaluators: Readonly<PolicyEvaluators>;

    protected definitions: Map<string, PolicyTypeDefinition>;

    /**
     * @throws SyntaxError when a type is defined twice, a built-in one included.
     */
    constructor(custom: PolicyTypeDefinition[] = []) {
        const definitions = [...PolicyDefaultTypes, ...custom];
        const { validators, evaluators } = buildPolicyTypeRegistries(definitions);

        this.validators = Object.freeze(validators);
        this.evaluators = Object.freeze(evaluators);
        this.definitions = new Map(definitions.map((definition) => [definition.type, definition]));
    }

    get(type: string): PolicyTypeDefinition | undefined {
        return this.definitions.get(type);
    }

    getAll(): PolicyTypeDefinition[] {
        return this.definitions.values().toArray();
    }

    isBuiltIn(type: string): boolean {
        return (Object.values(BuiltInPolicyType) as string[]).includes(type);
    }
}
