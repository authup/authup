/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { type Issue, defineIssueItem, prefixIssuePath } from '@ebec/core';
import { InternalError } from '@authup/errors';
import { buildIssuesForZodError } from '@validup/zod';
import { ValidupError } from 'validup';
import { z } from 'zod';
import type { BasePolicy, IdentityPolicyData } from '../../policy/index.ts';
import {
    BuiltInPolicyType,
    IdentityPermissionBindingPolicyEvaluator,
    LocalPolicyDecisionPoint,
    PolicyData,
    PolicyDefaultEvaluators,
    PolicyEngine,
} from '../../policy/index.ts';
import type {
    IPermissionEvaluator,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
} from '../evaluator/index.ts';
import { PermissionEvaluator } from '../evaluator/index.ts';
import { PermissionError } from '../error/index.ts';
import { buildPermissionKey } from '../helpers/index.ts';
import { PermissionMemoryProvider } from '../provider/index.ts';
import { normalizeRealmScope } from '../realm-scope/index.ts';
import type { RealmScope } from '../realm-scope/index.ts';
import type { BasePermission, PermissionPolicyBinding } from '../types.ts';
import { AuthorizationCatalogStaleError } from './error.ts';
import { AUTHORIZATION_POLICY_WITHHELD_TYPE } from './constants.ts';
import { projectAuthorizationPolicy, projectAuthorizationPolicyPartially } from './policy.ts';
import { parseAuthorizationCheckEvaluatorInput } from './check-schema.ts';
import { parseAuthorizationEvaluatorInput, parseAuthorizationSnapshotInput } from './schema.ts';
import { parseAuthorizationSnapshotEvaluatorInput } from './snapshot-schema.ts';
import type {
    AuthorizationCatalog,
    AuthorizationCheckEvaluatorInput,
    AuthorizationEvaluatorInput,
    AuthorizationEvaluatorOptions,
    AuthorizationGrant,
    AuthorizationPolicy,
    AuthorizationSnapshot,
    AuthorizationSnapshotEvaluatorInput,
    AuthorizationSnapshotInput,
} from './types.ts';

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

/**
 * Every refusal of the DOCUMENT is a `ValidupError` carrying the path of the
 * member at fault, the shape `parseAuthorizationEvaluatorInput` raises and the
 * one a consumer can render. A bare `Error` carries neither a code nor a path,
 * so nothing downstream can normalize it.
 */
function refuseDocument(message: string, path: PropertyKey[]) : never {
    throw new ValidupError([defineIssueItem({ message, path })]);
}

function refuseDocumentWithIssues(issues: Issue[]) : never {
    throw new ValidupError(issues);
}

function toPolicy(tree: AuthorizationPolicy) : BasePolicy {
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
function withheldPolicy() : BasePolicy {
    return { type: AUTHORIZATION_POLICY_WITHHELD_TYPE };
}

const UNSTORABLE = Symbol('unstorable');

function toStorableValue(
    value: unknown,
    key?: string,
    ancestors: Set<object> = new Set<object>(),
) : unknown {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return value;
    }

    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : UNSTORABLE;
    }

    if (value instanceof RegExp) {
        return key === '$regex' ? String(value) : UNSTORABLE;
    }

    if (typeof value !== 'object' || ancestors.has(value)) {
        return UNSTORABLE;
    }

    if (!Array.isArray(value)) {
        const prototype = Object.getPrototypeOf(value);

        if (prototype !== null && prototype !== Object.prototype) {
            return UNSTORABLE;
        }
    }

    ancestors.add(value);

    try {
        if (Array.isArray(value)) {
            const output : unknown[] = [];

            for (const item of value) {
                const next = typeof item === 'undefined' ?
                    UNSTORABLE :
                    toStorableValue(item, undefined, ancestors);

                if (next === UNSTORABLE) {
                    return UNSTORABLE;
                }

                output.push(next);
            }

            return output;
        }

        const output : Record<string, unknown> = {};

        for (const [name, item] of Object.entries(value)) {
            if (typeof item === 'undefined') {
                continue;
            }

            const next = toStorableValue(item, name, ancestors);

            if (next === UNSTORABLE) {
                return UNSTORABLE;
            }

            output[name] = next;
        }

        return output;
    } finally {
        ancestors.delete(value);
    }
}

function toSerializablePolicy(input: BasePolicy) : BasePolicy | null {
    const output : Record<string, unknown> = {};

    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
        if (typeof value === 'undefined') {
            continue;
        }

        if (value instanceof Date) {
            output[key] = value.getTime();

            continue;
        }

        if (key === 'children' && Array.isArray(value)) {
            const children : BasePolicy[] = [];

            for (const child of value as BasePolicy[]) {
                const next = toSerializablePolicy(child);

                if (!next) {
                    return null;
                }

                children.push(next);
            }

            output[key] = children;

            continue;
        }

        const next = toStorableValue(value, key);

        if (next === UNSTORABLE) {
            return null;
        }

        output[key] = next;
    }

    return output;
}

function toPermission(input: BasePermission) : BasePermission {
    return {
        name: input.name,
        realmId: input.realmId ?? null,
        clientId: input.clientId ?? null,
        ...(input.decisionStrategy ? { decisionStrategy: input.decisionStrategy } : {}),
    };
}

function toBinding(
    permission: BasePermission,
    policies: BasePolicy[],
    realmScope?: `${RealmScope}`,
) : PermissionPolicyBinding {
    return {
        permission,
        ...(realmScope ? { realmScope } : {}),
        ...(policies.length > 0 ? { policies } : {}),
    };
}

/**
 * What an authorization evaluator is built from: the catalog and the
 * identity's grants (or a snapshot of them), resolved into permissions with
 * their policy trees. A definition and a grant share one shape, a permission
 * with the trees bound to it; they differ in role.
 */
type ResolvedAuthorization = {
    /**
     * Every permission of the catalog with the policies of its own
     * definition: what the permission demands of whoever asks, the same for
     * every identity. The evaluator looks a permission up here, and an
     * unknown name denies.
     */
    definitions: PermissionPolicyBinding[],
    /**
     * The permissions the identity holds, each with the realm reach and the
     * junction policies of that grant: what the identity was given. They are
     * evaluated as the identity's grants (`permissionBinding`) inside a
     * definition, so a permission passes only when its definition passes
     * and, where it binds them, one of these grants does.
     */
    grants: PermissionPolicyBinding[],
    /**
     * The definitions that exist but could not be resolved into policy trees
     * here: the server sent `policies: null`, or a tree does not project
     * under this copy's validators. Each binds the withheld node alone, which
     * no evaluator handles, so it fails closed: asked of a decision point
     * when there is one, denied otherwise. Their grants are dropped.
     */
    definitionsUnresolved: PermissionPolicyBinding[],
};

/**
 * The catalog and the grants reduced to the definition and grant bindings,
 * each tree as the validators produced it.
 */
async function resolveAuthorization(
    catalog: AuthorizationCatalog,
    grants: AuthorizationGrant[],
    validators: AuthorizationEvaluatorOptions['validators'],
    catalogAbsent: ReadonlySet<string> = new Set(),
) : Promise<ResolvedAuthorization> {
    const trees = new Map<string, AuthorizationPolicy>();
    const unevaluable = new Set<string>();

    for (const [id, raw] of Object.entries(catalog.policies)) {
        try {
            trees.set(id, await projectAuthorizationPolicy(raw, validators));
        } catch {
            unevaluable.add(id);
        }
    }

    // a tree that does not project in full is projected partially, once, and
    // only for a grant: a definition naming it stays unresolved instead
    const partialTrees = new Map<string, AuthorizationPolicy>();
    const projectGrantTree = async (id: string) : Promise<AuthorizationPolicy> => {
        let tree = partialTrees.get(id);

        if (!tree) {
            tree = await projectAuthorizationPolicyPartially(catalog.policies[id], validators);
            partialTrees.set(id, tree);
        }

        return tree;
    };

    const definitions : PermissionPolicyBinding[] = [];
    const definitionsUnresolved : PermissionPolicyBinding[] = [];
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

        const hasUnevaluablePolicies = entry.policies?.some((id) => unevaluable.has(id));

        if (hasUnevaluablePolicies || entry.policies === null) {
            permissions.set(key, null);
            definitionsUnresolved.push(toBinding(permission, [withheldPolicy()]));

            continue;
        }

        permissions.set(key, permission);

        const policies : BasePolicy[] = [];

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

    const bindings : PermissionPolicyBinding[] = [];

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

        const policies : BasePolicy[] = [];

        for (const id of grant.policies ?? []) {
            if (unevaluable.has(id)) {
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

    return {
        definitions,
        grants: bindings,
        definitionsUnresolved,
    };
}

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

/**
 * The evaluator over trusted definition and grant bindings: the engine with
 * its own binding evaluator, the memory provider, identity injection and
 * removal, the bypass-option refusal, the `realmMatch` data check and
 * `compile`.
 */
function createResolvedAuthorizationEvaluator(
    resolved: ResolvedAuthorization,
    identity: IdentityPolicyData | undefined,
    options: AuthorizationEvaluatorOptions,
) : IPermissionEvaluator {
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
        new IdentityPermissionBindingPolicyEvaluator(),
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

/**
 * An `IPermissionEvaluator` over the answer `POST /authorization/check`
 * served: the caller's own verdicts, keyed by the permission namespace
 * `(name, realmId, clientId)` and paired with the target realms they hold in.
 *
 * It is what a PUBLIC client gets where the catalog is out of reach. A public
 * client holds no secret, so it can obtain no `client_credentials` token and
 * has no credential of its own for the catalog's gate to be satisfied by;
 * publishing every policy predicate to it instead would be the wrong trade.
 * The verdicts are computed by the server from the same grants and the same
 * evaluators a request runs, so this is authoritative where the name-only
 * fallback it replaces is merely coarse.
 *
 * Two properties follow from the answer being a pre-gate:
 *
 * It is an UPPER BOUND, so `evaluate` and `evaluateOneOf` answer exactly what
 * the pre-gate pair answers. A check that depends on a resource row belongs to
 * whoever holds the row, and the server decides it there; answering such a
 * check here would mean inventing a verdict. That is the same bound the
 * name-only fallback already had, so nothing that gates on it loosens.
 *
 * And a resource realm is matched against what the REQUEST asked about: a
 * `realmMatch` naming a realm the request never carried is in no entry's list
 * and therefore denies. That is fail-closed by construction rather than by a
 * rule, and it is why a caller must ask about the realms its UI will ask
 * about.
 */
export async function createAuthorizationCheckEvaluator(
    input: AuthorizationCheckEvaluatorInput,
) : Promise<IPermissionEvaluator> {
    const { permissions, identity } = await parseAuthorizationCheckEvaluatorInput(input);

    const verdicts = new Map<string, Set<string | null>>();

    for (const permission of permissions) {
        verdicts.set(
            buildPermissionKey({
                name: permission.name,
                realmId: permission.realmId ?? null,
                clientId: permission.clientId ?? null,
            }),
            new Set<string | null>(permission.targetRealms),
        );
    }

    // The server resolves `own` / `ownOrNull` to the identity's realm ID, while
    // a caller may name its own realm either way: the reach comparison the
    // server makes accepts the id or the name, so the consumer has to as well,
    // or a check carrying the realm NAME would deny against an answer keyed by
    // the id.
    const ownKeys = new Set<string>();

    if (identity?.realmId) {
        ownKeys.add(identity.realmId);
    }

    if (identity?.realmName) {
        ownKeys.add(identity.realmName);
    }

    const matchesRealm = (realms: Set<string | null>, value: string | null) : boolean => {
        if (realms.has(value)) {
            return true;
        }

        if (value === null || !ownKeys.has(value)) {
            return false;
        }

        for (const key of ownKeys) {
            if (realms.has(key)) {
                return true;
            }
        }

        return false;
    };

    // A definition is matched by the context's realm and client, the
    // permission's own namespace, so a bare name matches the global one only.
    const holds = (
        ctx: PermissionEvaluationContext | PermissionCompileContext,
        name: string,
    ) : boolean => {
        const realms = verdicts.get(buildPermissionKey({
            name,
            realmId: ctx.realmId ?? null,
            clientId: ctx.clientId ?? null,
        }));

        if (!realms) {
            return false;
        }

        const { data } = ctx;

        if (!data || !data.has(BuiltInPolicyType.REALM_MATCH)) {
            // No resource realm named, so the question is whether the
            // permission is held at all, which it is: an entry only exists
            // when at least one requested realm passed.
            return true;
        }

        const value = data.get<string | string[] | null>(BuiltInPolicyType.REALM_MATCH);

        if (Array.isArray(value)) {
            // A resource spanning several realms needs every one of them,
            // fail-closed on the empty set, the rule `realmScopeMatches` applies.
            if (value.length === 0) {
                return false;
            }

            return value.every((entry) => matchesRealm(realms, entry ?? null));
        }

        return matchesRealm(realms, value ?? null);
    };

    const names = (ctx: PermissionEvaluationContext) : string[] => (Array.isArray(ctx.name) ?
        ctx.name :
        [ctx.name]);

    const assertEvery = async (ctx: PermissionEvaluationContext) : Promise<void> => {
        for (const name of names(ctx)) {
            if (!holds(ctx, name)) {
                throw PermissionError.evaluationFailed(ctx.name);
            }
        }
    };

    const assertSome = async (ctx: PermissionEvaluationContext) : Promise<void> => {
        const list = names(ctx);

        for (const name of list) {
            if (holds(ctx, name)) {
                return;
            }
        }

        throw PermissionError.evaluationFailed(ctx.name);
    };

    return {
        evaluate: assertEvery,
        evaluateOneOf: assertSome,
        preEvaluate: assertEvery,
        preEvaluateOneOf: assertSome,
        async compile(ctx: PermissionCompileContext) : Promise<PermissionCompileResult> {
            // A verdict set carries no row predicate, so nothing here can be
            // lowered into a query. `deny` is still sound and worth answering:
            // a name held in no requested realm cannot match a row either.
            const list = Array.isArray(ctx.name) ? ctx.name : [ctx.name];
            const hasPermission = list.some((name) => holds(ctx, name));

            if (hasPermission) {
                return { verdict: 'post' };
            }

            return { verdict: 'deny' };
        },
    };
}
