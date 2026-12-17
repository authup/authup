/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorContext,
    ActorIdentity,
    AuthorizationCatalogView,
    AuthorizationGrant,
    IAuthorizationCatalogCache,
    INarrowablePermissionEvaluator,
    IPermissionEvaluator,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
    PermissionPolicyBinding,
} from '@authup/access';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    PermissionError,
    buildPermissionKey,
    isSameGrant,
} from '@authup/access';
import { toUpstreamError } from '@authup/server-adapter-kit';
import type { BuildActorOptions } from './types.ts';

type GrantPair = { grant: AuthorizationGrant, binding: PermissionPolicyBinding };

type Snapshot = { view: AuthorizationCatalogView, pairs: GrantPair[] };
type SnapshotSource = () => Promise<Snapshot>;
type GrantsSource = (snapshot: Snapshot) => AuthorizationGrant[];

function namesOf(ctx: { name: string | string[] }) : string {
    return Array.isArray(ctx.name) ? ctx.name.join(', ') : ctx.name;
}

function buildGrantKey(grant: AuthorizationGrant) : string {
    return `${buildPermissionKey({
        name: grant.name,
        realmId: grant.realm_id ?? null,
        clientId: grant.client_id ?? null,
    })}/${grant.realm_scope ?? 'own'}`;
}

/**
 * The binding of each wire grant over one pinned catalog, in one pass. The
 * snapshot keeps the input order and only removes grants, so each binding
 * belongs to the next grant with its permission key and realm scope. This
 * holds because access drops grants per definition (every grant of a
 * permission key), never a single grant: an unstorable grant tree is kept as
 * a withheld node.
 */
async function resolvePairs(view: AuthorizationCatalogView, grants: AuthorizationGrant[]) : Promise<GrantPair[]> {
    if (grants.length === 0) {
        return [];
    }

    const resolved = (await view.buildSnapshot(grants)).grants ?? [];
    const pairs : GrantPair[] = [];
    let next = 0;

    for (const binding of resolved) {
        const key = `${buildPermissionKey(binding.permission)}/${binding.realmScope ?? 'own'}`;

        while (next < grants.length && buildGrantKey(grants[next]) !== key) {
            next++;
        }

        if (next === grants.length) {
            break;
        }

        pairs.push({ grant: grants[next], binding });
        next++;
    }

    return pairs;
}

function isWithheld(policy: unknown) : boolean {
    const text = JSON.stringify(policy) ?? '';

    return text.includes(`"type":"${AUTHORIZATION_POLICY_WITHHELD_TYPE}"`);
}

/**
 * Bindings with a withheld node compare equal whatever the value it hides, so
 * a binding matching several different wire grants cannot say which one it
 * names: none of them is kept.
 */
function isAmbiguous(matches: GrantPair[]) : boolean {
    return matches.some((pair) => isWithheld(pair.binding.policies)) &&
        new Set(matches.map((pair) => JSON.stringify(pair.grant))).size > 1;
}

/**
 * A failed catalog read is the upstream's failure, whatever status or message
 * it carries: mapped like the token verifier maps its own requests. An error
 * building the snapshot is none, and a stale catalog must reach the cache.
 */
async function readSnapshot(
    catalogCache: IAuthorizationCatalogCache,
    build: (view: AuthorizationCatalogView) => Promise<Snapshot>,
) : Promise<Snapshot> {
    let own : { error: unknown } | undefined;

    try {
        return await catalogCache.withCatalog(async (view) => {
            try {
                return await build(view);
            } catch (error) {
                own = { error };

                throw error;
            }
        });
    } catch (e) {
        throw own && own.error === e ? e : toUpstreamError(e);
    }
}

class ActorPermissionEvaluator implements INarrowablePermissionEvaluator {
    protected options: BuildActorOptions;

    protected snapshot: SnapshotSource;

    protected grants: GrantsSource;

    protected evaluator: Promise<IPermissionEvaluator> | undefined;

    constructor(options: BuildActorOptions, snapshot: SnapshotSource, grants: GrantsSource) {
        this.options = options;
        this.snapshot = snapshot;
        this.grants = grants;
    }

    protected async resolve(ctx: { name: string | string[] }) : Promise<IPermissionEvaluator> {
        const { catalogCache, identity } = this.options;

        if (!catalogCache) {
            throw PermissionError.denied(namesOf(ctx));
        }

        if (!this.evaluator) {
            const evaluator = (async () => {
                const snapshot = await this.snapshot();

                return snapshot.view.createEvaluator({
                    identity: identity ? { ...identity } : undefined,
                    grants: identity ? this.grants(snapshot) : undefined,
                });
            })();

            this.evaluator = evaluator;
            evaluator.catch(() => {
                if (this.evaluator === evaluator) {
                    this.evaluator = undefined;
                }
            });
        }

        return this.evaluator;
    }

    async evaluate(ctx: PermissionEvaluationContext) : Promise<void> {
        return (await this.resolve(ctx)).evaluate(ctx);
    }

    async evaluateOneOf(ctx: PermissionEvaluationContext) : Promise<void> {
        return (await this.resolve(ctx)).evaluateOneOf(ctx);
    }

    async preEvaluate(ctx: PermissionEvaluationContext) : Promise<void> {
        return (await this.resolve(ctx)).preEvaluate(ctx);
    }

    async preEvaluateOneOf(ctx: PermissionEvaluationContext) : Promise<void> {
        return (await this.resolve(ctx)).preEvaluateOneOf(ctx);
    }

    async compile(ctx: PermissionCompileContext) : Promise<PermissionCompileResult> {
        return (await this.resolve(ctx)).compile(ctx);
    }

    narrowGrants(named: PermissionPolicyBinding[]) : IPermissionEvaluator {
        return new ActorPermissionEvaluator(this.options, this.snapshot, (snapshot) => {
            const own = this.grants(snapshot);

            const held = snapshot.pairs.filter((pair) => own.includes(pair.grant));
            const kept = new Set<GrantPair>();

            for (const one of named) {
                const matches = held.filter((pair) => isSameGrant(one, pair.binding));

                if (!isAmbiguous(matches)) {
                    matches.forEach((pair) => kept.add(pair));
                }
            }

            return held.filter((pair) => kept.has(pair)).map((pair) => pair.grant);
        });
    }
}

/**
 * An actor pins the first catalog read for its life: build one per request,
 * never cache it across requests.
 */
export function buildActor(options: BuildActorOptions = {}) : ActorContext<ActorIdentity> {
    const wire = options.grants ?? [];
    let snapshot : Promise<Snapshot> | undefined;
    const resolveOnce = () : Promise<Snapshot> => {
        const { catalogCache, identity } = options;

        if (!catalogCache) {
            return Promise.reject(PermissionError.denied('catalog'));
        }

        if (!snapshot) {
            const current = readSnapshot(catalogCache, async (view) => ({
                view,
                pairs: identity ? await resolvePairs(view, wire) : [],
            }));

            snapshot = current;
            current.catch(() => {
                if (snapshot === current) {
                    snapshot = undefined;
                }
            });
        }

        return snapshot as Promise<Snapshot>;
    };

    return {
        permissionEvaluator: new ActorPermissionEvaluator(options, resolveOnce, () => wire),
        identity: options.identity,
        grants: async () => {
            if (!options.identity || !options.catalogCache) {
                return [];
            }

            // an unstorable grant is evaluated but not listed, an ambiguous narrowing keeps none: fails closed
            return (await resolveOnce()).pairs.map((pair) => pair.binding);
        },
    };
}
