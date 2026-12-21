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
 * A policy as a flat object: `type` names the policy definition it belongs
 * to, and the remaining properties are its settings.
 *
 * Open by default, so any policy can be held. A built-in policy has a
 * closed type of its own (`TimePolicy`, `AttributesPolicy`, ...), which
 * extends `BasePolicy<Record<never, never>>`.
 */
export type BasePolicy<
    V extends Record<string, any> = Record<string, any>,
> = V & {
    /**
     * The type of the policy.
     */
    type?: string,

    /**
     * Invert evaluation result of policy (true->false and false->true)
     */
    invert?: boolean,
};
