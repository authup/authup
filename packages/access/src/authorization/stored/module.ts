/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { buildPermissionKey } from '../../permission/grant/index.ts';
import type { Grant } from '../../permission/grant/index.ts';
import type { AnyPolicy } from '../../policy/index.ts';
import {
    resolveAuthorizationDefinitions,
    resolveAuthorizationGrants,
    toBinding,
    toPermission,
    withheldPolicy,
} from '../resolved.ts';
import type { ResolvedAuthorizationDefinitions } from '../resolved.ts';
import { parseAuthorizationCatalog, parseAuthorizationGrantsInput } from '../schema.ts';
import type { AuthorizationBuildOptions, AuthorizationGrantsInput } from '../types.ts';
import { toSerializablePolicy } from './serialize.ts';

function toStorableDefinitions(resolved: ResolvedAuthorizationDefinitions) : Grant[] {
    const definitions : Grant[] = [];

    for (const binding of resolved.definitions) {
        const policies : AnyPolicy[] = [];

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

        definitions.push(toBinding(toPermission(binding.permission), policies));
    }

    return definitions;
}

/**
 * The permission definitions of the catalog `GET /authorization` serves, as
 * plain data that shares no object with the input and survives a JSON round
 * trip: what `createAuthorizationEvaluatorFactory` takes. They belong to the
 * app, not to an identity, so one list serves every request until the
 * catalog changes.
 *
 * A definition the server could not project (`policies: null`), or whose tree
 * this copy cannot project under `options.validators` or cannot store, is
 * left out, which denies it. A duplicate permission namespace is refused.
 *
 * Two values are converted so they survive JSON. A `Date` at the top of a
 * node's configuration is emitted as its epoch milliseconds: a JSON round trip
 * turns a `Date` into a timestamp string the date policy's validator refuses,
 * while every built-in validator taking a `Date` takes the number for the
 * same instant. A `RegExp` under a `$regex` key is emitted as its slash
 * literal (`"/^adm/i"`), the form the attributes evaluator reads back.
 *
 * Three limits follow. The conversion happens in the stored lists only:
 * `createAuthorizationEvaluator` hands evaluators the validator output
 * unchanged, while a custom policy type evaluated from stored lists must
 * accept a number wherever it accepts a `Date`, or its definition drops. Any
 * other value JSON cannot carry faithfully (a nested `Date`, a `RegExp`
 * elsewhere, a `bigint`, a non-finite number, a function, a class instance,
 * `undefined` in an array) makes its tree one that cannot be stored, treated
 * like a tree that does not project. A custom validator must be a fixed point
 * of its own output, since the factory projects a stored tree again.
 */
export async function buildAuthorizationDefinitions(
    catalog: unknown,
    options: AuthorizationBuildOptions = {},
) : Promise<Grant[]> {
    const parsed = await parseAuthorizationCatalog(catalog);

    return toStorableDefinitions(await resolveAuthorizationDefinitions(parsed, options.validators));
}

/**
 * The grants of one identity, as the introspection endpoints report them,
 * resolved against the catalog into plain data like
 * `buildAuthorizationDefinitions` answers: what an identity carries as
 * `grants` into `AuthorizationEvaluatorFactory.create`.
 *
 * Its rules are `createAuthorizationEvaluator`'s. A grant referencing a
 * definition or a policy the catalog lacks throws
 * `AuthorizationCatalogStaleError`, the signal to refetch the catalog, unless
 * `options.catalogAbsent` names it. Every grant of a definition
 * `buildAuthorizationDefinitions` leaves out is dropped. A grant whose
 * junction tree carries a binding check is kept with that tree, a term that
 * cannot be evaluated, and one whose junction tree does not project in full
 * or cannot be stored is kept with its partial projection
 * (`projectAuthorizationPolicyPartially`) or the withheld node, so only the
 * part that cannot be projected is withheld and the composite around it keeps
 * deciding (#3823). Neither may become an absent grant, which an inverted
 * binding check would read as "holds none". The input order is kept.
 */
export async function buildAuthorizationGrants(
    input: AuthorizationGrantsInput,
    options: AuthorizationBuildOptions = {},
) : Promise<Grant[]> {
    const { catalog, grants } = await parseAuthorizationGrantsInput(input);
    const resolved = await resolveAuthorizationDefinitions(catalog, options.validators);
    const permissions = new Set(toStorableDefinitions(resolved)
        .map((definition) => buildPermissionKey(definition.permission)));

    const bindings = await resolveAuthorizationGrants(
        catalog,
        resolved,
        grants,
        options.validators,
        options.catalogAbsent,
    );
    const output : Grant[] = [];

    for (const binding of bindings) {
        const permission = toPermission(binding.permission);

        if (!permissions.has(buildPermissionKey(permission))) {
            continue;
        }

        output.push(toBinding(
            permission,
            (binding.policies ?? []).map((policy) => toSerializablePolicy(policy) ?? withheldPolicy()),
            binding.realmScope,
        ));
    }

    return output;
}
