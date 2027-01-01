/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { type Issue, defineIssueItem, prefixIssuePath } from '@ebec/core';
import { InternalError } from '@authup/errors';
import { buildIssuesForZodError } from '@validup/zod';
import { ValidupError } from 'validup';
import { z } from 'zod';
import type {
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
} from '../permission/evaluator/index.ts';
import { PermissionEvaluator } from '../permission/evaluator/index.ts';
import type { INarrowablePermissionEvaluator } from '../actor/index.ts';
import { buildPermissionKey, isGrantEqual, isSameGrant } from '../permission/grant/index.ts';
import type { BasePermission, Grant } from '../permission/grant/index.ts';
import { PermissionMemoryProvider } from '../permission/provider/index.ts';
import type { AnyPolicy, IdentityPolicyData } from '../policy/index.ts';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    BuiltInPolicyType,
    LocalPolicyDecisionPoint,
    PermissionBindingPolicyEvaluator,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyEngine,
} from '../policy/index.ts';
import { normalizeRealmScope } from '../realm-scope/index.ts';
import type { RealmScope } from '../realm-scope/index.ts';
import { AuthorizationCatalogStaleError } from './error/index.ts';
import { containsWithheldPolicy, projectAuthorizationPolicy, projectAuthorizationPolicyPartially } from './policy.ts';
import { parseAuthorizationCatalog, parseAuthorizationHolder } from './schema.ts';
import type {
    AuthorizationCatalog,
    AuthorizationEvaluatorInput,
    AuthorizationEvaluatorOptions,
    AuthorizationGrant,
    AuthorizationPolicy,
} from './types.ts';

/**
 * What an authorization evaluator is built from: the catalog and the
 * identity's grants (or a snapshot of them), resolved into permissions with
 * their policy trees. A definition and a grant share one shape, a permission
 * with the trees bound to it; they differ in role.
 */
export type ResolvedAuthorization = {
    /**
     * Every permission of the catalog with the policies of its own
     * definition: what the permission demands of whoever asks, the same for
     * every identity. The evaluator looks a permission up here, and an
     * unknown name denies.
     */
    definitions: Grant[],
    /**
     * The permissions the identity holds, each with the realm reach and the
     * junction policies of that grant: what the identity was given. They are
     * evaluated as the identity's grants (`permissionBinding`) inside a
     * definition, so a permission passes only when its definition passes
     * and, where it binds them, one of these grants does.
     */
    grants: Grant[],
    /**
     * The definitions that exist but could not be resolved into policy trees
     * here: the server sent `policies: null`, or a tree does not project
     * under this copy's validators. Each binds the withheld node alone, which
     * no evaluator handles, so it fails closed: asked of a decision point
     * when there is one, denied otherwise. Their grants are dropped.
     */
    definitionsUnresolved: Grant[],
};

export function toPolicy(tree: AuthorizationPolicy) : AnyPolicy {
    const {
        invert,
        children,
        ...policy
    } = tree;

    return {
        ...policy,
        ...(typeof invert === 'boolean' ? { invert } : {}),
        ...(children ? { children: children.map((child) => toPolicy(child)) } : {}),
    };
}

/**
 * The node a grant tree the snapshot cannot store is kept as: no evaluator
 * answers its type (`createResolvedAuthorizationEvaluator` removes one a caller registers),
 * so the grant stays a term that cannot be evaluated. Dropping the grant
 * instead would let an inverted binding check pass where the server denies.
 */
export function withheldPolicy() : AnyPolicy {
    return { type: AUTHORIZATION_POLICY_WITHHELD_TYPE };
}

export function toPermission(input: BasePermission) : BasePermission {
    return {
        name: input.name,
        realmId: input.realmId ?? null,
        clientId: input.clientId ?? null,
        ...(input.decisionStrategy ? { decisionStrategy: input.decisionStrategy } : {}),
    };
}

export function toBinding(
    permission: BasePermission,
    policies: AnyPolicy[],
    realmScope?: `${RealmScope}`,
) : Grant {
    return {
        permission,
        ...(realmScope ? { realmScope } : {}),
        ...(policies.length > 0 ? { policies } : {}),
    };
}

/**
 * Every refusal of the DOCUMENT is a `ValidupError` carrying the path of the
 * member at fault, the shape `parseAuthorizationEvaluatorInput` raises and the
 * one a consumer can render. A bare `Error` carries neither a code nor a path,
 * so nothing downstream can normalize it.
 */
function refuseDocument(message: string, path: PropertyKey[]) : never {
    throw new ValidupError([defineIssueItem({ message, path })]);
}

/**
 * The definitions half of a catalog: what every identity is asked, resolved
 * once per catalog read, plus what the grants half needs to bind a grant.
 */
export type ResolvedAuthorizationDefinitions = Pick<ResolvedAuthorization, 'definitions' | 'definitionsUnresolved'> & {
    /**
     * The permission of each definition by its key; null for one that exists
     * but could not be resolved, whose grants are dropped.
     */
    permissions: Map<string, BasePermission | null>,
    /**
     * Every policy tree of the catalog that projects in full, by id.
     */
    trees: Map<string, AuthorizationPolicy>,
    /**
     * The policy trees that do not, by id, each with its partial projection
     * once a grant asked for it.
     */
    treesPartial: Map<string, AuthorizationPolicy | undefined>,
};

/**
 * The catalog reduced to the definition bindings, each tree as the
 * validators produced it.
 */
export async function resolveAuthorizationDefinitions(
    catalog: AuthorizationCatalog,
    validators: AuthorizationEvaluatorOptions['validators'],
) : Promise<ResolvedAuthorizationDefinitions> {
    const trees = new Map<string, AuthorizationPolicy>();
    const treesPartial = new Map<string, AuthorizationPolicy | undefined>();

    for (const [id, raw] of Object.entries(catalog.policies)) {
        try {
            trees.set(id, await projectAuthorizationPolicy(raw, validators));
        } catch {
            treesPartial.set(id, undefined);
        }
    }

    const definitions : Grant[] = [];
    const definitionsUnresolved : Grant[] = [];
    const permissions = new Map<string, BasePermission | null>();

    for (const [index, entry] of catalog.permissions.entries()) {
        const permission = toPermission(entry);
        const key = buildPermissionKey(permission);

        if (permissions.has(key)) {
            refuseDocument(
                `The catalog defines the permission ${key} more than once.`,
                ['catalog', 'permissions', index],
            );
        }

        const hasUnevaluablePolicies = entry.policies?.some((id) => treesPartial.has(id));

        if (hasUnevaluablePolicies || entry.policies === null) {
            permissions.set(key, null);
            definitionsUnresolved.push(toBinding(permission, [withheldPolicy()]));

            continue;
        }

        permissions.set(key, permission);

        const policies : AnyPolicy[] = [];

        for (const [i, id] of entry.policies.entries()) {
            const tree = trees.get(id);

            if (!tree) {
                refuseDocument(
                    `The catalog does not declare the policy ${id}.`,
                    ['catalog', 'permissions', index, 'policies', i],
                );
            }

            policies.push(toPolicy(tree));
        }

        definitions.push(toBinding(permission, policies));
    }

    return {
        definitions,
        definitionsUnresolved,
        permissions,
        trees,
        treesPartial,
    };
}

/**
 * The grants of one identity bound to the resolved definitions of the
 * catalog they name.
 */
export async function resolveAuthorizationGrants(
    catalog: AuthorizationCatalog,
    resolved: ResolvedAuthorizationDefinitions,
    grants: AuthorizationGrant[],
    validators: AuthorizationEvaluatorOptions['validators'],
    catalogAbsent: ReadonlySet<string> = new Set(),
) : Promise<Grant[]> {
    const {
        permissions,
        trees,
        treesPartial,
    } = resolved;

    // a tree that does not project in full is projected partially, once, and
    // only for a grant: a definition naming it stays unresolved instead
    const projectGrantTree = async (id: string) : Promise<AuthorizationPolicy> => {
        let tree = treesPartial.get(id);

        if (!tree) {
            tree = await projectAuthorizationPolicyPartially(catalog.policies[id], validators);
            treesPartial.set(id, tree);
        }

        return tree;
    };

    const bindings : Grant[] = [];

    for (const grant of grants) {
        const key = buildPermissionKey({
            name: grant.name,
            realmId: grant.realm_id ?? null,
            clientId: grant.client_id ?? null,
        });
        const permission = permissions.get(key);

        if (typeof permission === 'undefined') {
            if (catalogAbsent.has(`permission:${key}`)) {
                continue;
            }

            throw new AuthorizationCatalogStaleError(`The catalog does not define the permission ${key}.`, `permission:${key}`);
        }

        if (permission === null) {
            continue;
        }

        const policies : AnyPolicy[] = [];

        for (const id of grant.policies ?? []) {
            if (treesPartial.has(id)) {
                policies.push(toPolicy(await projectGrantTree(id)));

                continue;
            }

            const tree = trees.get(id);

            if (!tree) {
                if (catalogAbsent.has(`policy:${id}`)) {
                    policies.push(withheldPolicy());

                    continue;
                }

                throw new AuthorizationCatalogStaleError(`The catalog does not declare the policy ${id}.`, `policy:${id}`);
            }

            policies.push(toPolicy(tree));
        }

        bindings.push(toBinding(permission, policies, normalizeRealmScope(grant.realm_scope)));
    }

    return bindings;
}

/**
 * A validated catalog with its definitions resolved: what one catalog read
 * is reduced to once, for every evaluator built over it.
 */
export type ResolvedAuthorizationCatalog = {
    catalog: AuthorizationCatalog,
    definitions: ResolvedAuthorizationDefinitions,
};

export async function resolveAuthorizationCatalog(
    input: unknown,
    validators: AuthorizationEvaluatorOptions['validators'],
) : Promise<ResolvedAuthorizationCatalog> {
    const catalog = await parseAuthorizationCatalog(input);

    return { catalog, definitions: await resolveAuthorizationDefinitions(catalog, validators) };
}

/**
 * The evaluator of an identity and its grants over a resolved catalog.
 */
export async function createAuthorizationEvaluatorOver(
    resolved: ResolvedAuthorizationCatalog,
    input: Omit<AuthorizationEvaluatorInput, 'catalog'>,
    options: AuthorizationEvaluatorOptions,
) : Promise<INarrowablePermissionEvaluator> {
    const { grants, identity } = await parseAuthorizationHolder(input);

    return createResolvedAuthorizationEvaluator({
        definitions: resolved.definitions.definitions,
        grants: await resolveAuthorizationGrants(
            resolved.catalog,
            resolved.definitions,
            grants,
            options.validators,
            options.catalogAbsent,
        ),
        definitionsUnresolved: resolved.definitions.definitionsUnresolved,
    }, identity, options);
}

/**
 * Every value `realmScopeMatches` decides, and nothing it would have to guess
 * at (#3636): a realm key, `null` for a global row, or a list of either for a
 * row spanning several realms. An empty key and an empty list are legal and
 * DENY there (no identity's realm is the empty string, and the empty set is
 * fail-closed), so refusing them here would make the consumer the one side
 * that errors where the server answers. `undefined` stays refused: the server
 * coerces it to `null`, which reads as a global row, and a caller passing an
 * absent column should hear about it rather than reach the global rows.
 */
const realmMatchSchema = z.union([z.string(), z.array(z.string().nullable()), z.null()]);

function refuseDocumentWithIssues(issues: Issue[]) : never {
    throw new ValidupError(issues);
}

/**
 * The evaluator over trusted definition and grant bindings: the engine with
 * its own binding evaluator, the memory provider, identity injection and
 * removal, the bypass-option refusal, the `realmMatch` data check and
 * `compile`. Narrowed, it holds those of its own grants that a named one
 * equals; one with a withheld part is never kept, since two different trees
 * look the same once withheld, and no other decision point is asked, since it
 * would answer for all of the identity's grants.
 */
export function createResolvedAuthorizationEvaluator(
    resolved: ResolvedAuthorization,
    identity: IdentityPolicyData | undefined,
    options: AuthorizationEvaluatorOptions,
) : INarrowablePermissionEvaluator {
    const { grants } = resolved;

    // With decision points, a definition that cannot be evaluated here stays one
    // withheld node instead of disappearing, so it is forwarded like any
    // other permission the local engine cannot settle.
    const decisionPoints = options.decisionPoints ?? [];
    const definitions = decisionPoints.length > 0 ?
        [
            ...resolved.definitions,
            ...resolved.definitionsUnresolved,
        ] :
        resolved.definitions;

    const local = new LocalPolicyDecisionPoint(Object.fromEntries(
        Object.entries(options.evaluators ?? PolicyDefaultEvaluators)
            .filter(([type]) => type !== AUTHORIZATION_POLICY_WITHHELD_TYPE),
    ));

    local.registerEvaluator(
        BuiltInPolicyType.PERMISSION_BINDING,
        new PermissionBindingPolicyEvaluator(),
    );

    const evaluator = new PermissionEvaluator({
        provider: new PermissionMemoryProvider(definitions),
        policyEngine: new PolicyEngine({ decisionPoints: [local, ...decisionPoints] }),
    });

    const withIdentity = (input?: PolicyData) : PolicyData => {
        const data = input?.clone() ?? new PolicyData();

        if (!identity) {
            // symmetrical with the branch below, which overwrites the key:
            // the document proved no identity, so the caller may not supply
            // one either, nor grants to go with it
            data.delete(BuiltInPolicyType.IDENTITY);

            return data;
        }

        data.set(BuiltInPolicyType.IDENTITY, {
            id: identity.id,
            type: identity.type,
            realmId: identity.realmId ?? undefined,
            realmName: identity.realmName ?? undefined,
            clientId: identity.clientId ?? null,
            grants,
        });

        return data;
    };

    const forGate = (ctx: PermissionEvaluationContext) : PermissionEvaluationContext => {
        if (
            ctx.options?.policiesIncluded ||
            ctx.options?.policiesExcluded ||
            ctx.options?.pendingPolicies
        ) {
            throw new InternalError('The authorization evaluator does not accept policy bypass options.');
        }

        return {
            name: ctx.name,
            realmId: ctx.realmId,
            clientId: ctx.clientId,
            data: withIdentity(ctx.data),
            ...(ctx.options?.decisionStrategy || ctx.options?.transitions ?
                {
                    options: {
                        ...(ctx.options.decisionStrategy ? { decisionStrategy: ctx.options.decisionStrategy } : {}),
                        ...(ctx.options.transitions ? { transitions: ctx.options.transitions } : {}),
                    },
                } :
                {}),
        };
    };

    const forResource = (ctx: PermissionEvaluationContext) : PermissionEvaluationContext => {
        const next = forGate(ctx);

        if (next.data!.has(BuiltInPolicyType.REALM_MATCH)) {
            const value = next.data!.get(BuiltInPolicyType.REALM_MATCH);
            const outcome = realmMatchSchema.safeParse(value);

            if (!outcome.success) {
                refuseDocumentWithIssues(
                    buildIssuesForZodError(outcome.error, value)
                        .map((issue) => prefixIssuePath(issue, ['data', BuiltInPolicyType.REALM_MATCH])),
                );
            }
        }

        return next;
    };

    return {
        narrowGrants(named: Grant[]) {
            return createResolvedAuthorizationEvaluator({
                ...resolved,
                // under the definition's permission, whose strategy is the one that decides
                grants: grants.filter((held) => named.some((grant) => isGrantEqual(grant, held) &&
                    isSameGrant({ ...grant, permission: held.permission }, held)) &&
                    !held.policies?.some((policy) => containsWithheldPolicy(policy as AuthorizationPolicy))),
            }, identity, { ...options, decisionPoints: [] });
        },
        async evaluate(ctx: PermissionEvaluationContext) : Promise<void> {
            return evaluator.evaluate(forResource(ctx));
        },
        async evaluateOneOf(ctx: PermissionEvaluationContext) : Promise<void> {
            return evaluator.evaluateOneOf(forResource(ctx));
        },
        async preEvaluate(ctx: PermissionEvaluationContext) : Promise<void> {
            return evaluator.preEvaluate(forGate(ctx));
        },
        async preEvaluateOneOf(ctx: PermissionEvaluationContext) : Promise<void> {
            return evaluator.preEvaluateOneOf(forGate(ctx));
        },
        async compile(ctx: PermissionCompileContext) : Promise<PermissionCompileResult> {
            if (ctx.data?.has(BuiltInPolicyType.REALM_MATCH) || ctx.data?.has(BuiltInPolicyType.ATTRIBUTES)) {
                throw new InternalError('Compile authorization without resource realm or row attributes.');
            }

            if (typeof ctx.realm !== 'undefined' && ctx.realm !== false) {
                const outcome = realmMatchSchema.safeParse(ctx.realm);

                if (!outcome.success) {
                    refuseDocumentWithIssues(
                        buildIssuesForZodError(outcome.error, ctx.realm)
                            .map((issue) => prefixIssuePath(issue, ['realm'])),
                    );
                }
            }

            return evaluator.compile({
                name: ctx.name,
                realmId: ctx.realmId,
                clientId: ctx.clientId,
                data: withIdentity(ctx.data),
                realmAttributeName: ctx.realmAttributeName,
                clientAttributeName: ctx.clientAttributeName,
                ...(typeof ctx.realm !== 'undefined' ? { realm: ctx.realm } : {}),
            });
        },
    };
}
