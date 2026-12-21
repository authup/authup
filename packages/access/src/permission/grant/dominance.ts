/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { isEqual } from 'smob';
import type { AnyPolicy } from '../../policy/index.ts';
import { compareRealmScope } from '../../realm-scope/index.ts';
import type { GrantCompareOptions, PermissionGrant } from './types.ts';

/**
 * Project a policy node onto what is compared: drop its `id`, which the
 * caller of this function has already compared, and the properties the
 * caller names as not affecting evaluation, and recurse through `children`
 * (the only property that carries nested policy nodes). Settings (e.g. an
 * `attributes` `query`) are left untouched, so an `id` or a named key
 * *inside* a query is never mistaken for the policy's own.
 */
function normalizePolicyForEquality(policy: AnyPolicy, ignore: ReadonlySet<string>): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(policy as Record<string, unknown>)) {
        if (key === 'id' || ignore.has(key)) {
            continue;
        }

        if (
            key === 'children' &&
            Array.isArray(value)
        ) {
            result[key] = value.map((child) => normalizePolicyForEquality(child as AnyPolicy, ignore));

            continue;
        }

        result[key] = value;
    }

    return result;
}

/**
 * Whether two restriction policies are provably the SAME policy for domination purposes — by
 * persisted identity OR by identical configuration, never by evaluated effect. Fast path: equal
 * primary-key `id` means the same persisted row (the `typeof … === 'string'` guards keep an
 * id-less / missing-id policy out of it — never `undefined === undefined`). Otherwise fall back to
 * a structural value-compare of the configuration (`normalizePolicyForEquality` strips the `id`
 * and the properties the caller names in `ignore`, `isEqual` deep-compares the rest), so two
 * distinct policies with identical config — the same predicate — still dominate. Comparing by
 * *effect* is undecidable (a policy is a predicate over PolicyData), so we accept ONLY provable
 * identity or provable structural equality; a genuinely different configuration is treated as
 * distinct (fail-closed) — isSuperset must never assume one restriction covers a different one.
 */
function isPolicyEquivalent(parent: AnyPolicy, child: AnyPolicy, ignore: ReadonlySet<string>): boolean {
    const parentId = (parent as { id?: unknown }).id;
    const childId = (child as { id?: unknown }).id;

    if (
        typeof parentId === 'string' &&
        typeof childId === 'string' &&
        parentId === childId
    ) {
        return true;
    }

    return isEqual(normalizePolicyForEquality(parent, ignore), normalizePolicyForEquality(child, ignore));
}

/**
 * Whether the actor's `parent` policy provably covers the target's `child` policy on a shared
 * permission. Conservative / fail-closed:
 *  - an unrestricted parent (no policy) covers any child;
 *  - a restricted parent NEVER covers an unrestricted child — it cannot confer the wider,
 *    policy-free reach it does not itself hold;
 *  - two restricted grants cover one another only when their policies are provably equivalent.
 *    A DIFFERENT policy is NOT assumed to be a subset (#3159: the predecessor treated any two
 *    policy-bound grants as mutually dominating, a latent over-permit across disjoint policy
 *    scopes — e.g. an actor restricted to `department=X` conferring a `department=Y` grant).
 */
function policyDominates(parent: AnyPolicy | undefined, child: AnyPolicy | undefined, ignore: ReadonlySet<string>): boolean {
    if (!parent) {
        return true;
    }

    if (!child) {
        return false;
    }

    return isPolicyEquivalent(parent, child, ignore);
}

/**
 * Whether the actor's `parent` grant covers the target's `child` grant: it reaches at least as
 * far (ordered none < own < ownOrNull < any) AND its policy provably covers the child's
 * (see `policyDominates`). Used per grant by `isSuperset` over the aggregated disjunction —
 * every child grant must be dominated by SOME parent grant.
 *
 * `options.ignore` names the policy properties that do not affect evaluation (see
 * `GrantCompareOptions`).
 */
export function grantDominates(
    parent: PermissionGrant,
    child: PermissionGrant,
    options: GrantCompareOptions = {},
): boolean {
    if (compareRealmScope(parent.realmScope, child.realmScope) < 0) {
        return false;
    }

    return policyDominates(parent.policy, child.policy, new Set(options.ignore));
}
