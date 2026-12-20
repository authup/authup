/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The options the built-in policy types declare (`PolicyDefaultValidators`),
 * a policy's own `invert` and a composite's `children` excluded.
 */
export const POLICY_OPTION_NAMES = Object.freeze([
    'attributeName',
    'attributeNameStrict',
    'attributeNullMatchAll',
    'dayOfMonth',
    'dayOfWeek',
    'dayOfYear',
    'decisionStrategy',
    'end',
    'interval',
    'names',
    'query',
    'resource',
    'scope',
    'start',
    'types',
] as const);

export type PolicyOptionName = typeof POLICY_OPTION_NAMES[number];
