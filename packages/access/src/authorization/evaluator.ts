/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator } from '../permission/evaluator/index.ts';
import { createResolvedAuthorizationEvaluator, resolveAuthorization } from './resolved.ts';
import { parseAuthorizationEvaluatorInput } from './schema.ts';
import type { AuthorizationEvaluatorInput, AuthorizationEvaluatorOptions } from './types.ts';

/**
 * Build a resource-server (or console) evaluator from the catalog
 * `GET /authorization` serves, the identity's grants as the introspection
 * endpoints report them, and the identity itself. Rejects legacy, incomplete
 * and unsupported input. A grant referencing a definition or a policy the
 * catalog lacks throws `AuthorizationCatalogStaleError`, the signal to
 * refetch the catalog: the grants come from a fresh introspection while the
 * catalog may predate the definition or the junction row. A reference a
 * refetched read confirmed absent (`options.catalogAbsent`) is dropped
 * instead, or withheld when it names a policy. A definition the
 * server could not project travels with `policies: null` instead of being
 * left out, so a grant of it is dropped rather than reported stale: the
 * definition layer cannot be evaluated here, a refetch changes nothing, and
 * the permission denies until the policy is fixed.
 *
 * A tree THIS copy cannot project is the same condition read from the other
 * side, and it is per tree: a policy type the validator registry lacks (a
 * type newer than this package, or a custom one the caller did not register)
 * or a configuration its validator refuses denies the definitions that reference
 * it, exactly as `policies: null` does. A grant that names it keeps the tree's
 * partial projection, the part that cannot be projected withheld, so the term
 * settles where the rest of the tree decides it and cannot be evaluated where
 * it does not, as on the server (#3823). One such tree never takes the evaluator
 * down for the permissions that do not use it. A malformed catalog still
 * throws: a duplicate permission namespace is not a data condition.
 *
 * Both the identity and the grants are optional. Without an identity no grant
 * is bound and any IDENTITY key the caller supplied is REMOVED, so the
 * binding evaluator answers with missing data exactly as the server does for
 * an anonymous request, only a definition whose policies need no identity can
 * pass, and a caller can never inject an identity the document did not prove.
 * Grants without the identity they belong to are refused.
 *
 * The REALM_MATCH data key follows the server's own three-way rule: a
 * resource that carries a realm passes it (null for a global row, which
 * `own` denies), a resource with no realm dimension passes nothing and reach
 * neutral-passes. `preEvaluate` / `preEvaluateOneOf` are the pre-gate and
 * enforce reach only when that key is present. `compile` returns the
 * allow/deny/conditional/post contract; a `post` collection query must be
 * rejected or evaluated over every candidate before paging. The supplied
 * identity is authoritative; `options.decisionStrategy` is forwarded and the
 * policy include, exclude and pending options are refused.
 *
 * The policy type set is open (#3635): `options.validators` decides which
 * trees project and `options.evaluators` how they evaluate, the built-in
 * registries by default. A custom type needs both, the validator the server
 * projected it with and the evaluator the server decides it with; given only
 * the first it projects and then denies. The binding evaluator is always this
 * function's own, since it is what binds the introspected grants.
 *
 * With `options.decisionPoints`, a permission that is not evaluable here
 * because a node has no evaluator is asked of each of them in order until one
 * decides (e.g. `AuthZENPolicyDecisionPoint`, authup's AuthZEN endpoint).
 */
export async function createAuthorizationEvaluator(
    input: AuthorizationEvaluatorInput,
    options: AuthorizationEvaluatorOptions = {},
) : Promise<IPermissionEvaluator> {
    const {
        catalog,
        grants,
        identity,
    } = await parseAuthorizationEvaluatorInput(input);

    const resolved = await resolveAuthorization(catalog, grants, options.validators, options.catalogAbsent);

    return createResolvedAuthorizationEvaluator(resolved, identity, options);
}
