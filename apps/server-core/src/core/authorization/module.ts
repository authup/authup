/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthorizationCatalog,
    AuthorizationDefinition,
    AuthorizationPolicy,
    PolicyConfig,
} from '@authup/access';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    buildPermissionKey,
    projectAuthorizationPolicy,
    projectAuthorizationPolicyPartially,
} from '@authup/access';
import { InternalError } from '@authup/errors';
import type { AuthorizationCatalogBuilderContext, AuthorizationRealmReach } from './types.ts';

type PolicyDrop = {
    policyId: string | undefined,
    message: string,
};

export function readPolicyId(policy: PolicyConfig) : string {
    const { id } = policy as { id?: unknown };

    if (typeof id !== 'string' || id.length === 0) {
        throw new InternalError('An authorization policy tree must carry its id.');
    }

    return id;
}

/**
 * A row's own realm, `undefined` when it carries no such column. Absent is NOT
 * global: every loader hands the builder whole rows, so a node without the
 * column is a row this build cannot place, and placing it globally would make
 * it reachable by every caller holding `ownOrNull`.
 */
function readRealmId(row: PolicyConfig) : string | null | undefined {
    const { realmId } = row as { realmId?: unknown };

    if (typeof realmId === 'string') {
        return realmId;
    }

    return realmId === null ? null : undefined;
}

/**
 * Every realm a tree touches, its children included. A child row carries its
 * own `realmId` and nothing pins it to its parent's (`PolicyService.save`
 * requires authority over the parent, not realm equality), so a reachable
 * composite can hold a child of a realm the caller may not read, and the
 * child's configuration travels inside the parent's projection.
 */
function collectRealmIds(tree: PolicyConfig, into: Set<string | null | undefined>) : Set<string | null | undefined> {
    into.add(readRealmId(tree));

    const { children } = tree as { children?: PolicyConfig[] };

    for (const child of children ?? []) {
        collectRealmIds(child, into);
    }

    return into;
}

function compareKeys(a: string, b: string) : number {
    if (a < b) {
        return -1;
    }

    return a > b ? 1 : 0;
}

function definitionKey(definition: AuthorizationDefinition) : string {
    return buildPermissionKey({
        name: definition.name,
        realmId: definition.realmId,
        clientId: definition.clientId,
    });
}

/**
 * The catalog is built for ONE caller, narrowed to the realms its own read
 * grant reaches, because `GET /permissions` and `GET /policies` narrow the
 * same rows the same way (#3593) and this route aggregates them.
 *
 * What reach removes is the policy CONFIGURATION, never an entry: a definition
 * out of reach travels with `policies: null`, the tombstone an unprojectable
 * one already uses, and a policy tree out of reach travels as a node no
 * consumer can project. Both tell a consumer the same thing, deny this one and
 * drop its grants, and both keep the key space whole. An ABSENT definition
 * has to keep meaning exactly one thing, that the caller's copy is older than
 * the definition, since that is the one signal a refetch answers.
 */
export async function buildAuthorizationCatalog(
    ctx: AuthorizationCatalogBuilderContext,
    canReachRealm: AuthorizationRealmReach,
) : Promise<AuthorizationCatalog> {
    // keyed on the realm itself, never on a stand-in: `null` (global) and an
    // empty string are different rows and must not share a verdict
    const reach = new Map<string | null, boolean>();
    const canReach = async (realmId: string | null) : Promise<boolean> => {
        const held = reach.get(realmId);

        if (typeof held !== 'undefined') {
            return held;
        }

        const result = await canReachRealm(realmId);

        reach.set(realmId, result);

        return result;
    };

    // A tree is one policy expression, so it travels whole or not at all: one
    // node out of reach withholds the tree, since a partial one would deny or
    // permit by a rule the caller cannot see. That is fail-closed by design: a
    // consumer reads a grant of such a tree as one that cannot be evaluated,
    // even where the part it may not see would not have decided it.
    const canReachTree = async (tree: PolicyConfig) : Promise<boolean> => {
        for (const realmId of collectRealmIds(tree, new Set<string | null | undefined>())) {
            if (typeof realmId === 'undefined' || !await canReach(realmId)) {
                return false;
            }
        }

        return true;
    };

    // Prototype-free: the keys are policy ids, and an id of `__proto__` would
    // set the prototype of a plain object instead of becoming an own entry,
    // so the definition referencing it would name a policy the catalog does
    // not carry. Unreachable while ids are uuid primary keys, and one word.
    const policies : Record<string, AuthorizationPolicy> = Object.create(null);
    const withheld = new Set<string>();

    const project = async (trees: PolicyConfig[]) : Promise<string[] | PolicyDrop> => {
        const projected : [string, AuthorizationPolicy][] = [];

        for (const tree of trees) {
            let id : string | undefined;

            try {
                id = readPolicyId(tree);

                // A reach that could not be decided is no reach: the tree is
                // withheld whole, never handed to the grant branch below, which
                // carries the projectable part of a tree without a reach check.
                const reachable = await canReachTree(tree).catch(() => false);

                if (!reachable) {
                    withheld.add(id);
                    projected.push([id, { type: AUTHORIZATION_POLICY_WITHHELD_TYPE }]);

                    continue;
                }

                projected.push([
                    id,
                    Object.hasOwn(policies, id) ? policies[id]! : await projectAuthorizationPolicy(tree, ctx.policyTypes.validators),
                ]);
            } catch (e) {
                return {
                    policyId: id,
                    message: Error.isError(e) ? e.message : String(e),
                };
            }
        }

        for (const [id, tree] of projected) {
            policies[id] = tree;
        }

        return projected.map(([id]) => id);
    };

    const permissions : [string, AuthorizationDefinition][] = [];
    const definitions = await ctx.catalogRepository.findDefinitions();

    for (const [permission, trees] of definitions) {
        const entry : AuthorizationDefinition = {
            name: permission.name,
            realmId: permission.realmId ?? null,
            clientId: permission.clientId ?? null,
            decisionStrategy: permission.decisionStrategy ?? null,
            policies: [],
        };
        const key = definitionKey(entry);

        if (!await canReach(entry.realmId)) {
            entry.policies = null;
            permissions.push([key, entry]);

            continue;
        }

        const ids = await project(trees);

        if (!Array.isArray(ids)) {
            ctx.logger?.warn(
                `Carried the definition of permission ${key} in the authorization catalog without its policies` +
                `${ids.policyId ? ` (policy ${ids.policyId})` : ''}: ${ids.message}. ` +
                'Every consumer denies it and drops a grant of it until the policy is fixed.',
            );
        }

        const hasEvaluablePolicies = Array.isArray(ids) && ids.every((id) => !withheld.has(id));

        entry.policies = hasEvaluablePolicies ? ids : null;
        permissions.push([key, entry]);
    }

    const grantPolicies = await ctx.catalogRepository.findGrantPolicies();

    for (const tree of grantPolicies) {
        const ids = await project([tree]);

        if (Array.isArray(ids)) {
            continue;
        }

        // A grant tree this catalog cannot project still travels, as its partial
        // projection: only the part that cannot be projected becomes the node no
        // consumer can project, so a consumer settles the grant where the rest
        // of the tree decides it and reads it as one that cannot be evaluated
        // where it does not, as the server does. A consumer never told about it
        // would settle an inverted binding check the other way (#3823). Without
        // an id there is nothing a grant could name, so that tree is dropped.
        if (ids.policyId) {
            withheld.add(ids.policyId);
            policies[ids.policyId] = await projectAuthorizationPolicyPartially(tree, ctx.policyTypes.validators);

            ctx.logger?.warn(
                `Carried the grant policy ${ids.policyId} in the authorization catalog with the part it cannot ` +
                `project withheld: ${ids.message}. Every consumer evaluates a grant of it without that part ` +
                'until the policy is fixed.',
            );

            continue;
        }

        ctx.logger?.warn(
            `Dropped a grant policy from the authorization catalog: ${ids.message}. ` +
            'The introspection drops every grant of it as well.',
        );
    }

    permissions.sort(([a], [b]) => compareKeys(a, b));

    return {
        policies,
        permissions: permissions.map(([, entry]) => entry),
        meta: {
            policyTypes: ctx.policyTypes.getAll()
                .map((definition) => definition.type)
                .filter((type) => !ctx.policyTypes.isBuiltIn(type)),
        },
    };
}
