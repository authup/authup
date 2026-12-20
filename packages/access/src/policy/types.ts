/*
 * Copyright (c) 2024-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Container } from 'validup';

/**
 * A policy type's configuration validator, keyed by the type it validates.
 */
export type PolicyValidators = Record<string, Container<Record<string, any>>>;

/**
 * One configured policy: the type of the policy it configures, and the
 * value for that type. The value is everything besides `type`, `invert`
 * included.
 *
 * Open by default, so any policy can be held: name the value to check it.
 */
export type PolicyConfig<
    T extends string = string,
    V extends Record<string, any> = Record<string, any>,
> = V & {
    /**
     * The type of the policy this configures.
     */
    type?: T,

    /**
     * Invert evaluation result of policy (true->false and false->true)
     */
    invert?: boolean,
};

/**
 * What every policy value holds, whatever its type.
 */
export type PolicyValue = PolicyConfig<string, Record<never, never>>;
