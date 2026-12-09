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
import { PermissionError, buildAuthorizationSnapshot, isSameGrant } from '@authup/access';
import type { BuildActorOptions } from './types.ts';

type GrantsSource = () => Promise<AuthorizationGrant[]>;
type PairsSource = () => Promise<GrantPair[]>;

function namesOf(ctx: { name: string | string[] }) : string {
    return Array.isArray(ctx.name) ? ctx.name.join(', ') : ctx.name;
}

type GrantPair = { grant: AuthorizationGrant, binding: PermissionPolicyBinding };

/**
 * The binding of each wire grant, over one catalog read. A grant that
 * resolves to nothing is dropped; when that happens the grants are resolved
 * one by one so the pairing stays exact.
 */
async function resolvePairs(
    catalog: IAuthorizationCatalogCache,
    grants: AuthorizationGrant[],
) : Promise<GrantPair[]> {
    if (grants.length === 0) {
        return [];
    }

    return catalog.withCatalog(async (document) => {
        const all = await buildAuthorizationSnapshot({ catalog: document, grants });
        const resolved = all.grants ?? [];

        if (resolved.length === grants.length) {
            return grants.map((grant, index) => ({ grant, binding: resolved[index] }));
        }

        const pairs : GrantPair[] = [];

        for (const grant of grants) {
            const one = await buildAuthorizationSnapshot({ catalog: document, grants: [grant] });
            const binding = one.grants?.[0];

            if (binding) {
                pairs.push({ grant, binding });
            }
        }

        return pairs;
    });
}

class ActorPermissionEvaluator implements INarrowablePermissionEvaluator {
    protected options: BuildActorOptions;

    protected grants: GrantsSource;

    protected pairs: PairsSource;

    protected evaluator: Promise<IPermissionEvaluator> | undefined;

    constructor(options: BuildActorOptions, grants: GrantsSource, pairs: PairsSource) {
        this.pairs = pairs;
        this.options = options;
        this.grants = grants;
    }

    protected async resolve(ctx: { name: string | string[] }) : Promise<IPermissionEvaluator> {
        const { catalog } = this.options;

        if (!catalog) {
            throw PermissionError.denied(namesOf(ctx));
        }

        if (!this.evaluator) {
            const evaluator = (async () => {
                const { identity } = this.options;

                return catalog.createEvaluator({
                    identity: identity ? { ...identity } : undefined,
                    grants: identity ? await this.grants() : undefined,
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
        return new ActorPermissionEvaluator(this.options, async () => {
            const own = await this.grants();
            const pairs = await this.pairs();

            return pairs
                .filter((pair) => own.includes(pair.grant))
                .filter((pair) => named.some((one) => isSameGrant(one, pair.binding)))
                .map((pair) => pair.grant);
        }, this.pairs);
    }
}

export function buildActor(options: BuildActorOptions = {}) : ActorContext<ActorIdentity> {
    const wire = options.grants ?? [];
    let pairs : Promise<GrantPair[]> | undefined;
    const resolveOnce = () : Promise<GrantPair[]> => {
        if (!options.catalog) {
            return Promise.resolve([]);
        }

        if (!pairs) {
            const current = resolvePairs(options.catalog, wire);

            pairs = current;
            current.catch(() => {
                if (pairs === current) {
                    pairs = undefined;
                }
            });
        }

        return pairs;
    };

    return {
        permissionEvaluator: new ActorPermissionEvaluator(options, async () => wire, resolveOnce),
        identity: options.identity,
        grants: async () => {
            if (!options.identity) {
                return [];
            }

            return (await resolveOnce()).map((pair) => pair.binding);
        },
    };
}
