/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    ActorContext,
    ActorIdentity,
    AuthorizationEvaluatorOptions,
    AuthorizationGrant,
    Grant,
    IAuthorizationCatalogCache,
    INarrowablePermissionEvaluator,
    IPermissionEvaluator,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
} from '@authup/access';
import {
    AUTHORIZATION_POLICY_WITHHELD_TYPE,
    PermissionError,
    buildAuthorizationGrants,
    buildPermissionKey,
    createAuthorizationEvaluator,
    isSameGrant,
} from '@authup/access';
import { toUpstreamError } from '@authup/server-adapter-kit';
import type { BuildActorOptions } from './types.ts';

type GrantPair = { grant: AuthorizationGrant, binding: Grant };

/** One catalog read with the options of its cache, and the actor's grants resolved over it. */
type CatalogRead = {
    catalog: unknown,
    options: AuthorizationEvaluatorOptions,
    pairs: GrantPair[]
};
type CatalogReadSource = () => Promise<CatalogRead>;
type GrantsSource = (read: CatalogRead) => AuthorizationGrant[];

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
 * The binding of each wire grant over one catalog read, in one pass. The
 * built list keeps the input order and only removes grants, so each binding
 * belongs to the next grant with its permission key and realm scope. This
 * holds because access drops grants per definition (every grant of a
 * permission key), never a single grant: an unstorable grant tree is kept as
 * a withheld node.
 */
async function resolvePairs(
    catalog: unknown,
    options: AuthorizationEvaluatorOptions,
    grants: AuthorizationGrant[],
) : Promise<GrantPair[]> {
    if (grants.length === 0) {
        return [];
    }

    const resolved = await buildAuthorizationGrants({ catalog, grants }, options);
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
 * resolving the grants is none, and a stale catalog must reach the cache.
 */
async function readCatalog(
    catalogCache: IAuthorizationCatalogCache,
    build: (catalog: unknown, options: AuthorizationEvaluatorOptions) => Promise<CatalogRead>,
) : Promise<CatalogRead> {
    let own : { error: unknown } | undefined;

    try {
        return await catalogCache.withCatalog(async (catalog, options) => {
            try {
                return await build(catalog, options);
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

    protected read: CatalogReadSource;

    protected grants: GrantsSource;

    protected evaluator: Promise<IPermissionEvaluator> | undefined;

    constructor(options: BuildActorOptions, read: CatalogReadSource, grants: GrantsSource) {
        this.options = options;
        this.read = read;
        this.grants = grants;
    }

    protected async resolve(ctx: { name: string | string[] }) : Promise<IPermissionEvaluator> {
        const { catalogCache, identity } = this.options;

        if (!catalogCache) {
            throw PermissionError.denied(namesOf(ctx));
        }

        if (!this.evaluator) {
            const evaluator = (async () => {
                const read = await this.read();

                return createAuthorizationEvaluator({
                    catalog: read.catalog,
                    identity: identity ? { ...identity } : undefined,
                    grants: identity ? this.grants(read) : undefined,
                }, read.options);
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

    narrowGrants(named: Grant[]) : IPermissionEvaluator {
        return new ActorPermissionEvaluator(this.options, this.read, (read) => {
            const own = this.grants(read);

            const held = read.pairs.filter((pair) => own.includes(pair.grant));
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
    let read : Promise<CatalogRead> | undefined;
    const resolveOnce = () : Promise<CatalogRead> => {
        const { catalogCache, identity } = options;

        if (!catalogCache) {
            return Promise.reject(PermissionError.denied('catalog'));
        }

        if (!read) {
            const current = readCatalog(catalogCache, async (catalog, options) => ({
                catalog,
                options,
                pairs: identity ? await resolvePairs(catalog, options, wire) : [],
            }));

            read = current;
            current.catch(() => {
                if (read === current) {
                    read = undefined;
                }
            });
        }

        return read as Promise<CatalogRead>;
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
