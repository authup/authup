/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildPermissionKey } from '../../permission/grant/index.ts';
import type { PermissionPolicyBinding } from '../../permission/grant/index.ts';
import type { BasePolicy } from '../../policy/index.ts';
import {
    resolveAuthorization,
    toBinding,
    toPermission,
    withheldPolicy,
} from '../resolved.ts';
import { parseAuthorizationSnapshotInput } from '../schema.ts';
import type { AuthorizationEvaluatorOptions, AuthorizationSnapshot, AuthorizationSnapshotInput } from '../types.ts';
import { toSerializablePolicy } from './serialize.ts';

/**
 * The catalog and the identity's grants as the introspection endpoints report
 * them, reduced to the two lists `createAuthorizationEvaluator` evaluates, as
 * plain data that shares no object with the input and survives a JSON round
 * trip. No identity is needed.
 *
 * Its rules are the evaluator's. A grant referencing a definition or a policy
 * the catalog lacks throws `AuthorizationCatalogStaleError`, the signal to
 * refetch the catalog, unless `options.catalogAbsent` names it. A definition
 * the server could not project (`policies: null`) or whose tree this copy cannot project under
 * `options.validators` is left out, which denies it, and every grant of it is
 * dropped. A grant whose junction tree carries a binding check is kept with
 * that tree, a term that cannot be evaluated, and one whose junction tree does
 * not project in full is kept with its partial projection
 * (`projectAuthorizationPolicyPartially`), so only the part that cannot be
 * projected is withheld and the composite around it keeps deciding (#3823).
 * Neither may become an absent grant, which an inverted binding check would
 * read as "holds none". A duplicate
 * permission namespace is refused. `grants` is always present, possibly empty.
 *
 * Two values are converted so they survive JSON. A `Date` at the top of a
 * node's configuration is emitted as its epoch milliseconds: a JSON round trip
 * turns a `Date` into a timestamp string the date policy's validator refuses,
 * while every built-in validator taking a `Date` takes the number for the
 * same instant. A `RegExp` under a `$regex` key is emitted as its slash
 * literal (`"/^adm/i"`), the form the attributes evaluator reads back.
 *
 * Three limits follow. The conversion happens in the snapshot only:
 * `createAuthorizationEvaluator` hands evaluators the validator output
 * unchanged, while a custom policy type evaluated from a snapshot must accept
 * a number wherever it accepts a `Date`, or its definition drops. Any other
 * value JSON cannot carry faithfully (a nested `Date`, a `RegExp` elsewhere,
 * a `bigint`, a non-finite number, a function, a class instance, `undefined`
 * in an array) makes its tree one the snapshot cannot store, treated like a
 * tree that does not project: a definition naming it is left out, a grant
 * naming it keeps the withheld node in place of the whole tree. A custom validator must be
 * a fixed point of its own output, since the snapshot evaluator projects a
 * stored tree again.
 */
export async function buildAuthorizationSnapshot(
    input: AuthorizationSnapshotInput,
    options: Pick<AuthorizationEvaluatorOptions, 'validators' | 'catalogAbsent'> = {},
) : Promise<AuthorizationSnapshot> {
    const { catalog, grants } = await parseAuthorizationSnapshotInput(input);
    const resolved = await resolveAuthorization(catalog, grants, options.validators, options.catalogAbsent);

    const definitions : PermissionPolicyBinding[] = [];
    const permissions = new Set<string>();

    for (const binding of resolved.definitions) {
        const policies : BasePolicy[] = [];

        for (const policy of binding.policies ?? []) {
            const next = toSerializablePolicy(policy);

            if (!next) {
                break;
            }

            policies.push(next);
        }

        if (policies.length !== (binding.policies ?? []).length) {
            continue;
        }

        const permission = toPermission(binding.permission);

        permissions.add(buildPermissionKey(permission));
        definitions.push(toBinding(permission, policies));
    }

    const stored : PermissionPolicyBinding[] = [];

    for (const binding of resolved.grants) {
        const permission = toPermission(binding.permission);

        if (!permissions.has(buildPermissionKey(permission))) {
            continue;
        }

        stored.push(toBinding(
            permission,
            (binding.policies ?? []).map((policy) => toSerializablePolicy(policy) ?? withheldPolicy()),
            binding.realmScope,
        ));
    }

    return { definitions, grants: stored };
}
