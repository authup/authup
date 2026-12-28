/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthorizationCheckPermissions,
    IPermissionEvaluator,
    IdentityPolicyData,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
} from '@authup/access';
import {
    BuiltInPolicyType,
    PermissionEvaluator,
    PermissionMemoryProvider,
    PolicyEngine,
    createAuthorizationCheckEvaluator,
    toComparableRealmName,
} from '@authup/access';
import type { OAuth2TokenPermission } from '@authup/specs';

/**
 * What the store's evaluator needs to answer a resource realm the session's
 * verdicts were not asked about: they cover the identity's own realm and
 * `null` only, so any other realm is asked of the server, one realm per
 * request, through `load`, which the store memoizes.
 */
export type StorePermissionEvaluatorRealms = {
    /**
     * What the verdicts were computed for (identity, scope, grants): a commit
     * under the same key is the same session.
     */
    key: string,
    identity: IdentityPolicyData,
    permissions: AuthorizationCheckPermissions,
    load: (realm: string) => Promise<AuthorizationCheckPermissions | null>,
};

/**
 * The store's one permission evaluator for its whole lifetime. Consumers hold
 * on to `store.permissionEvaluator`, so a session commit swaps what it
 * DELEGATES to rather than the object itself: the evaluator built from the
 * catalog and the introspection's grants, or the name-only fallback for a
 * server predating `GET /authorization`. A reset denies everything.
 */
export class StorePermissionEvaluator implements IPermissionEvaluator {
    protected inner : IPermissionEvaluator;

    protected realms : StorePermissionEvaluatorRealms | undefined;

    constructor() {
        this.inner = buildFallback([]);
        this.realms = undefined;
    }

    /**
     * Without `realms`, the inner evaluator decides a resource realm alone.
     * The name-only view knows no reach, so it allows a held name in every
     * realm; the server stays the enforcement point.
     */
    setEvaluator(evaluator: IPermissionEvaluator, realms?: StorePermissionEvaluatorRealms) : void {
        this.inner = evaluator;
        this.realms = realms;
    }

    setPermissions(permissions: OAuth2TokenPermission[]) : void {
        this.inner = buildFallback(permissions);
        this.realms = undefined;
    }

    reset() : void {
        this.inner = buildFallback([]);
        this.realms = undefined;
    }

    async evaluate(ctx: PermissionEvaluationContext) : Promise<void> {
        const evaluator = await this.resolve(ctx);

        return evaluator.evaluate(ctx);
    }

    async evaluateOneOf(ctx: PermissionEvaluationContext) : Promise<void> {
        const evaluator = await this.resolve(ctx);

        return evaluator.evaluateOneOf(ctx);
    }

    async preEvaluate(ctx: PermissionEvaluationContext) : Promise<void> {
        const evaluator = await this.resolve(ctx);

        return evaluator.preEvaluate(ctx);
    }

    async preEvaluateOneOf(ctx: PermissionEvaluationContext) : Promise<void> {
        const evaluator = await this.resolve(ctx);

        return evaluator.preEvaluateOneOf(ctx);
    }

    async compile(ctx: PermissionCompileContext) : Promise<PermissionCompileResult> {
        const evaluator = await this.resolve(ctx);

        return evaluator.compile(ctx);
    }

    /**
     * The inner evaluator, or, for a `realmMatch` naming a realm the session's
     * verdicts do not cover, one over those verdicts plus the server's answer
     * for each such realm. A realm the server answers nothing for (a `404`)
     * stays denied; a failed request rejects.
     */
    protected async resolve(
        ctx: PermissionEvaluationContext | PermissionCompileContext,
    ) : Promise<IPermissionEvaluator> {
        const { inner, realms } = this;

        if (!realms || !ctx.data || !ctx.data.has(BuiltInPolicyType.REALM_MATCH)) {
            return inner;
        }

        const value = ctx.data.get<unknown>(BuiltInPolicyType.REALM_MATCH);
        const own = new Set<string>();

        if (realms.identity.realmId) {
            own.add(realms.identity.realmId);
        }

        const realmName = toComparableRealmName(realms.identity.realmName);

        if (realmName) {
            own.add(realmName);
        }

        const foreign = new Set<string>();

        for (const entry of (Array.isArray(value) ? value : [value])) {
            if (typeof entry === 'string' && !own.has(entry)) {
                foreign.add(entry);
            }
        }

        if (foreign.size === 0) {
            return inner;
        }

        const answers = await Promise.all([...foreign].map((realm) => realms.load(realm)));

        // The session ended or changed while the answers were in flight. An
        // equal commit (a revalidation) is the same session: its verdicts,
        // which may have been refreshed meanwhile, are the ones combined.
        const current = this.realms;

        if (!current || current.key !== realms.key) {
            return buildFallback([]);
        }

        return createAuthorizationCheckEvaluator({
            permissions: mergeVerdicts(current.permissions, answers),
            identity: current.identity,
        });
    }
}

/**
 * One verdict list out of several answers, a definition's target realms being
 * the union of what each answer holds it in.
 */
function mergeVerdicts(
    base: AuthorizationCheckPermissions,
    answers: (AuthorizationCheckPermissions | null)[],
) : AuthorizationCheckPermissions {
    const merged = new Map<string, AuthorizationCheckPermissions[number]>();

    for (const list of [base, ...answers]) {
        if (!list) {
            continue;
        }

        for (const entry of list) {
            const key = JSON.stringify([entry.name, entry.realmId ?? null, entry.clientId ?? null]);
            const existing = merged.get(key);

            if (existing) {
                merged.set(key, {
                    ...existing,
                    targetRealms: [...new Set([...existing.targetRealms, ...entry.targetRealms])],
                });
            } else {
                merged.set(key, entry);
            }
        }
    }

    // not Map#values().toArray(): an Iterator Helpers method the consoles'
    // browser floor (Safari 16.4) does not have
    const output : AuthorizationCheckPermissions = [];

    merged.forEach((entry) => {
        output.push(entry);
    });

    return output;
}

/**
 * An evaluator that denies every check, the state a session commits when its
 * authorization data could not be built at all. It is the name-only fallback
 * holding no grant, so nothing else has to know what denying looks like.
 */
export function createDenyAllPermissionEvaluator() : IPermissionEvaluator {
    return buildFallback([]);
}

function buildFallback(permissions: OAuth2TokenPermission[]) : IPermissionEvaluator {
    return new PermissionEvaluator({
        provider: new PermissionMemoryProvider(permissions.map((permission) => ({
            permission: {
                name: permission.name,
                realmId: permission.realm_id,
                clientId: permission.client_id,
            },
        }))),
        policyEngine: new PolicyEngine(),
    });
}
