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
 * What every policy has, whatever its type. A policy is a flat object:
 * `type` names the policy definition it belongs to, and its remaining
 * properties are its settings.
 *
 * Closed, so a type extending it (`TimePolicy`, `AttributesPolicy`, ...)
 * accepts only the settings it declares.
 */
export type BasePolicy = {
    /**
     * The type of the policy.
     */
    type?: string,

    /**
     * Invert evaluation result of policy (true->false and false->true)
     */
    invert?: boolean,
};

/**
 * A policy of any type, with whatever settings it carries: what a grant,
 * a composite's children or the engine holds.
 */
export type AnyPolicy = BasePolicy & {
    [key: string]: any
};
