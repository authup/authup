/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyEvaluators, PolicyTypeDefinition, PolicyValidators } from '@authup/access';

export interface IPolicyTypeRegistry {
    /**
     * The option validator per type: the policy write path and the catalog
     * projection read it.
     */
    readonly validators: Readonly<PolicyValidators>;
    /**
     * The evaluator per type: every policy engine is built from it.
     */
    readonly evaluators: Readonly<PolicyEvaluators>;

    get(type: string): PolicyTypeDefinition | undefined;

    getAll(): PolicyTypeDefinition[];

    isBuiltIn(type: string): boolean;
}
