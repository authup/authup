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

/**
 * The fields of a stored policy that do not affect its evaluation: its
 * identity, audit and label columns, the folder it is filed in (`pathId`,
 * which grants nothing) and the loaded `parent` / `realm` / `path` relation
 * objects. They are left out when two policies are compared
 * (`grantDominates`, `isSameGrant`), so two rows with identical settings
 * count as the same policy. `parent` is also a circular back-reference, and
 * `realm` / `path` are nested objects with an id of their own, so leaving
 * one in would break the deep compare.
 *
 * SECURITY INVARIANT: every field here must be one no policy evaluator
 * reads. Adding a field an evaluator reads makes two different policies
 * count as the same, which lets an actor assign more than it holds. A new
 * policy option must NOT be added: it is compared by default, which can
 * only refuse.
 */
export const POLICY_NON_SEMANTIC_FIELDS = Object.freeze([
    'builtIn',
    'name',
    'displayName',
    'description',
    'parentId',
    'parent',
    'realmId',
    'realm',
    'pathId',
    'path',
    'createdAt',
    'updatedAt',
] as const);
