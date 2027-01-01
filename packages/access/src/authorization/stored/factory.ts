/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { INarrowablePermissionEvaluator } from '../../actor/index.ts';
import { buildPermissionKey } from '../../permission/grant/index.ts';
import type { BasePermission, Grant } from '../../permission/grant/index.ts';
import type { AnyPolicy, IdentityPolicyData } from '../../policy/index.ts';
import {
    createResolvedAuthorizationEvaluator,
    toBinding,
    toPermission,
    toPolicy,
    withheldPolicy,
} from '../resolved.ts';
import { projectAuthorizationPolicy, projectAuthorizationPolicyPartially } from '../policy.ts';
import type {
    AuthorizationEvaluatorFactory,
    AuthorizationEvaluatorFactoryInput,
    AuthorizationEvaluatorOptions,
} from '../types.ts';
import { parseAuthorizationEvaluatorFactoryIdentity, parseAuthorizationEvaluatorFactoryInput } from './schema.ts';

/**
 * Project every tree of a stored definition again, under the caller's
 * registry. Null when one does not project: the definition then denies.
 */
async function reprojectDefinitionPolicies(
    binding: Grant,
    validators: AuthorizationEvaluatorOptions['validators'],
) : Promise<AnyPolicy[] | null> {
    const policies : AnyPolicy[] = [];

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
    binding: Grant,
    validators: AuthorizationEvaluatorOptions['validators'],
) : Promise<AnyPolicy[]> {
    const policies : AnyPolicy[] = [];

    for (const raw of binding.policies ?? []) {
        policies.push(toPolicy(await projectAuthorizationPolicyPartially(raw, validators)));
    }

    return policies;
}

/**
 * A factory of evaluators over the permission definitions of an app, as
 * `buildAuthorizationDefinitions` answers them. Each evaluator answers what
 * `createAuthorizationEvaluator` answers for the catalog the definitions and
 * the identity's grants were built from.
 *
 * The definitions are untrusted stored data, validated and projected here,
 * once: a malformed list or a definition carrying `realmScope` throws a
 * `ValidupError` naming the member, and every tree is projected again under
 * `options.validators`. A definition whose tree does not project is dropped,
 * which denies it. Duplicate permission namespaces are accepted: without
 * grants they are a disjunction, every definition of one namespace a
 * disjunct, and a definition carrying a binding check then denies, since no
 * grant can satisfy it.
 *
 * `create` is called per request, with the identity asking and the grants it
 * holds (`identity.grants`, as `buildAuthorizationGrants` answers them),
 * validated the same way. Without an identity the caller is anonymous; an
 * identity without `grants` holds none. A grant tree is projected partially,
 * the part that does not project withheld, so the grant is never lost, and a
 * grant naming no definition is dropped. A grant is evaluated under the
 * `permission` of the first definition of its namespace, so a stored grant
 * cannot disagree with it on `decisionStrategy`.
 *
 * Definitions and grants may come from different catalog reads. A grant then
 * meets the definition as it is now: its own restrictions are those it was
 * built with.
 *
 * Identity, reach, `compile` and the option rules are those
 * `createAuthorizationEvaluator` documents.
 */
export async function createAuthorizationEvaluatorFactory(
    input: AuthorizationEvaluatorFactoryInput,
    options: AuthorizationEvaluatorOptions = {},
) : Promise<AuthorizationEvaluatorFactory> {
    const definitions : Grant[] = [];
    const definitionsUnresolved : Grant[] = [];
    const permissions = new Map<string, BasePermission>();

    for (const entry of await parseAuthorizationEvaluatorFactoryInput(input)) {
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

    return {
        async create(input?: IdentityPolicyData) : Promise<INarrowablePermissionEvaluator> {
            const identity = await parseAuthorizationEvaluatorFactoryIdentity(input);
            const grants : Grant[] = [];

            for (const entry of identity?.grants ?? []) {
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
        },
    };
}
