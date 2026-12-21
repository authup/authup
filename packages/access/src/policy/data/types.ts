/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { BuiltInPolicyType } from '../built-in/constants.ts';
import type { IdentityPolicyData } from '../built-in/identity/types.ts';

/**
 * Typed seed for a permission evaluation's {@link PolicyData} bag.
 *
 * The well-known context keys are value-typed, so construction is discoverable and a
 * wrong-typed value is a compile error. The trailing index signature keeps the bag **open** —
 * a third-party evaluator may supply its own key without any change to this published type
 * (the `access` evaluator set is deliberately extensible).
 */
export type PolicyInput = {
    [BuiltInPolicyType.IDENTITY]?: IdentityPolicyData;
    [BuiltInPolicyType.ATTRIBUTES]?: Record<string, any>;
    [BuiltInPolicyType.REALM_MATCH]?: string | (string | null)[] | null;
    [BuiltInPolicyType.CLIENT_MATCH]?: string | null;
    [key: string]: any;
};

export interface IPolicyData {
    set(key: string, value: unknown): void;

    has(key: string): boolean;

    keys(): string[];

    get<T = unknown>(key: string): T;

    delete(key: string): void;

    isValidated(key: string): boolean;

    setValidated(key: string): void;

    clone(): IPolicyData
}
