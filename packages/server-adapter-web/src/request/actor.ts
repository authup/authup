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
    INarrowablePermissionEvaluator,
    IPermissionEvaluator,
    PermissionCompileContext,
    PermissionCompileResult,
    PermissionEvaluationContext,
    PermissionPolicyBinding,
} from '@authup/access';
import { PermissionError, buildAuthorizationSnapshot, isSameGrant } from '@authup/access';
import { useRequestIdentity } from './identity.ts';
import type { BuildRequestActorOptions } from './types.ts';

const actors = new WeakMap<Request, ActorContext<ActorIdentity>>();

type GrantsSource = () => Promise<AuthorizationGrant[]>;

function namesOf(ctx: { name: string | string[] }) : string {
    return Array.isArray(ctx.name) ? ctx.name.join(', ') : ctx.name;
}

/**
 * The binding of each wire grant, paired by position. Each grant is resolved
 * on its own, so one that resolves to nothing is dropped without shifting
 * the pairing.
 */
async function resolvePairs(
    options: BuildRequestActorOptions,
    grants: AuthorizationGrant[],
) : Promise<{ grant: AuthorizationGrant, binding: PermissionPolicyBinding }[]> {
    const { catalog } = options;

    if (!catalog) {
        return [];
    }

    const pairs : { grant: AuthorizationGrant, binding: PermissionPolicyBinding }[] = [];

    for (const grant of grants) {
        const snapshot = await buildAuthorizationSnapshot({ catalog: await catalog.get(), grants: [grant] });
        const binding = snapshot.grants?.[0];

        if (binding) {
            pairs.push({ grant, binding });
        }
    }

    return pairs;
}

class RequestPermissionEvaluator implements INarrowablePermissionEvaluator {
    protected options: BuildRequestActorOptions;

    protected request: Request;

    protected grants: GrantsSource;

    protected evaluator: Promise<IPermissionEvaluator> | undefined;

    constructor(request: Request, options: BuildRequestActorOptions, grants: GrantsSource) {
        this.request = request;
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
                const identity = useRequestIdentity(this.request);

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
        return new RequestPermissionEvaluator(this.request, this.options, async () => {
            const pairs = await resolvePairs(this.options, await this.grants());

            return pairs
                .filter((pair) => named.some((one) => isSameGrant(one, pair.binding)))
                .map((pair) => pair.grant);
        });
    }
}

export function buildRequestActor(
    request: Request,
    options: BuildRequestActorOptions = {},
) : ActorContext<ActorIdentity> {
    const existing = actors.get(request);

    if (existing) {
        return existing;
    }

    const wire = options.grants ?? [];
    let bindings : Promise<PermissionPolicyBinding[]> | undefined;

    const actor: ActorContext<ActorIdentity> = {
        permissionEvaluator: new RequestPermissionEvaluator(request, options, async () => wire),
        get identity() {
            return useRequestIdentity(request);
        },
        grants: async () => {
            if (!useRequestIdentity(request)) {
                return [];
            }

            if (!bindings) {
                bindings = resolvePairs(options, wire).then((pairs) => pairs.map((pair) => pair.binding));
                bindings.catch(() => {
                    bindings = undefined;
                });
            }

            return bindings;
        },
    };

    actors.set(request, actor);

    return actor;
}
