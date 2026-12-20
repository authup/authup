/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IPermissionEvaluator } from '../../permission/evaluator/index.ts';
import { buildPermissionKey } from '../../permission/grant/index.ts';
import type { BasePermission, PermissionPolicyBinding } from '../../permission/grant/index.ts';
import type { BasePolicy } from '../../policy/index.ts';
import {
    createResolvedAuthorizationEvaluator,
    toBinding,
    toPermission,
    toPolicy,
    withheldPolicy,
} from '../resolved.ts';
import { projectAuthorizationPolicy, projectAuthorizationPolicyPartially } from '../policy.ts';
import type { AuthorizationEvaluatorOptions, AuthorizationSnapshotEvaluatorInput } from '../types.ts';
import { parseAuthorizationSnapshotEvaluatorInput } from './schema.ts';

/**
 * Project every tree of a stored definition again, under the caller's
 * registry. Null when one does not project: the definition then denies.
 */
async function reprojectDefinitionPolicies(
    binding: PermissionPolicyBinding,
    validators: AuthorizationEvaluatorOptions['validators'],
) : Promise<BasePolicy[] | null> {
    const policies : BasePolicy[] = [];

    for (const raw of binding.policies ?? []) {
        try {
            policies.push(toPolicy(await projectAuthorizationPolicy(raw, validators)));
        } catch {
            return null;
        }
    }

    return policies;
}

/**
 * Project every tree of a stored grant again, partially: what does not
 * project is withheld, so the grant stays a term that is evaluated as far as
 * it can be rather than disappearing, which an inverted binding check would
 * read as "holds no such grant".
 */
async function reprojectGrantPolicies(
    binding: PermissionPolicyBinding,
    validators: AuthorizationEvaluatorOptions['validators'],
) : Promise<BasePolicy[]> {
    const policies : BasePolicy[] = [];

    for (const raw of binding.policies ?? []) {
        policies.push(toPolicy(await projectAuthorizationPolicyPartially(raw, validators)));
    }

    return policies;
}

/**
 * An evaluator over an `AuthorizationSnapshot` and the identity its grants
 * belong to, answering what `createAuthorizationEvaluator` answers for the
 * catalog and grants the snapshot was built from.
 *
 * The snapshot is untrusted stored data and is validated first: a malformed
 * envelope or a definition carrying `realmScope` throws a `ValidupError`
 * naming the member, and every tree is projected again under
 * `options.validators`. A definition whose tree does not project is dropped,
 * which denies it; a grant tree is projected partially, the part that does
 * not project withheld, so the grant is never lost, and a
 * grant naming no definition of the snapshot is dropped. A
 * grant is evaluated under the `permission` of the definition it names, so a
 * stored grant cannot disagree with it on `decisionStrategy`. Duplicate
 * definition namespaces are accepted: they are the flat case's disjunction.
 *
 * Identity, reach, `compile` and the option rules are those
 * `createAuthorizationEvaluator` documents. With an identity, its grants are
 * the snapshot's, a known and possibly empty list.
 */
export async function createAuthorizationSnapshotEvaluator(
    input: AuthorizationSnapshotEvaluatorInput,
    options: AuthorizationEvaluatorOptions = {},
) : Promise<IPermissionEvaluator> {
    const parsed = await parseAuthorizationSnapshotEvaluatorInput(input);
    const { identity } = parsed;

    const definitions : PermissionPolicyBinding[] = [];
    const definitionsUnresolved : PermissionPolicyBinding[] = [];
    const permissions = new Map<string, BasePermission>();

    for (const entry of parsed.snapshot.definitions) {
        const policies = await reprojectDefinitionPolicies(entry, options.validators);

        if (!policies) {
            definitionsUnresolved.push(toBinding(toPermission(entry.permission), [withheldPolicy()]));

            continue;
        }

        const permission = toPermission(entry.permission);
        const key = buildPermissionKey(permission);

        if (!permissions.has(key)) {
            permissions.set(key, permission);
        }

        definitions.push(toBinding(permission, policies));
    }

    const grants : PermissionPolicyBinding[] = [];

    for (const entry of parsed.snapshot.grants ?? []) {
        const permission = permissions.get(buildPermissionKey(toPermission(entry.permission)));

        if (!permission) {
            continue;
        }

        const policies = await reprojectGrantPolicies(entry, options.validators);

        grants.push(toBinding(permission, policies, entry.realmScope));
    }

    return createResolvedAuthorizationEvaluator({
        definitions,
        grants,
        definitionsUnresolved,
    }, identity, options);
}
