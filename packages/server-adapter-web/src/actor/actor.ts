/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorContext,
    ActorIdentity,
    AuthorizationGrant,
    IAuthorizationCatalogCache,
    INarrowablePermissionEvaluator,
    IPermissionEvaluator,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
    PermissionPolicyBinding,
} from '@authup/access';
import { PermissionError, isSameGrant } from '@authup/access';
import type { BuildActorOptions } from './types.ts';

type GrantPair = { grant: AuthorizationGrant, binding: PermissionPolicyBinding };

type Catalog = Parameters<IAuthorizationCatalogCache['buildSnapshot']>[0];
type Snapshot = { catalog: Catalog, pairs: GrantPair[] };
type SnapshotSource = () => Promise<Snapshot>;
type GrantsSource = (snapshot: Snapshot) => AuthorizationGrant[];

function namesOf(ctx: { name: string | string[] }) : string {
    return Array.isArray(ctx.name) ? ctx.name.join(', ') : ctx.name;
}

/**
 * The binding of each wire grant over one catalog value, with the cache's
 * validators. A grant that resolves to nothing is dropped; when that happens
 * the grants are resolved one by one so the pairing stays exact.
 */
async function resolvePairs(
    cache: IAuthorizationCatalogCache,
    catalog: Catalog,
    grants: AuthorizationGrant[],
) : Promise<GrantPair[]> {
    if (grants.length === 0) {
        return [];
    }

    const all = await cache.buildSnapshot(catalog, grants);
    const resolved = all.grants ?? [];

    if (resolved.length === grants.length) {
        return grants.map((grant, index) => ({ grant, binding: resolved[index] }));
    }

    const pairs : GrantPair[] = [];

    for (const grant of grants) {
        const one = await cache.buildSnapshot(catalog, [grant]);
        const binding = one.grants?.[0];

        if (binding) {
            pairs.push({ grant, binding });
        }
    }

    return pairs;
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
        const { catalog, identity } = this.options;

        if (!catalog) {
            throw PermissionError.denied(namesOf(ctx));
        }

        if (!this.evaluator) {
            const evaluator = (async () => {
                const snapshot = await this.snapshot();

                return catalog.createEvaluatorOver(snapshot.catalog, {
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

            return snapshot.pairs
                .filter((pair) => own.includes(pair.grant))
                .filter((pair) => named.some((one) => isSameGrant(one, pair.binding)))
                .map((pair) => pair.grant);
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
        const { catalog, identity } = options;

        if (!catalog) {
            return Promise.reject(PermissionError.denied('catalog'));
        }

        if (!snapshot) {
            const current = catalog.withCatalog(async (document) => ({
                catalog: document,
                pairs: identity ? await resolvePairs(catalog, document, wire) : [],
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
            if (!options.identity || !options.catalog) {
                return [];
            }

            return (await resolveOnce()).pairs.map((pair) => pair.binding);
        },
    };
}
