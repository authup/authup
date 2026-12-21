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
 * One configured policy, as a flat object: `type` names the policy it
 * configures, and the remaining properties are that policy's settings.
 *
 * Open by default, so any policy can be held. A built-in policy has a
 * closed type of its own (`TimePolicy`, `AttributesPolicy`, ...).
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
 * What every policy config holds, whatever its type. The built-in policy
 * types extend it, which keeps them closed.
 */
export type PolicyConfigBase = PolicyConfig<string, Record<never, never>>;
