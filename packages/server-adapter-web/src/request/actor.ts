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
import { PermissionError, isSameGrant } from '@authup/access';
import { useRequestIdentity } from './identity.ts';
import type { BuildRequestActorOptions } from './types.ts';

const actors = new WeakMap<Request, ActorContext<ActorIdentity>>();

function toAuthorizationGrant(binding: PermissionPolicyBinding) : AuthorizationGrant {
    const policies = (binding.policies ?? []).map((policy) => {
        const { id } = policy as { id?: unknown };

        if (typeof id !== 'string') {
            // dropping it would widen the grant
            throw new TypeError('A grant policy must carry the string id the catalog names it by.');
        }

        return id;
    });

    return {
        name: binding.permission.name,
        realm_id: binding.permission.realmId ?? null,
        client_id: binding.permission.clientId ?? null,
        realm_scope: binding.realmScope ?? null,
        policies,
    };
}

function namesOf(ctx: { name: string | string[] }) : string {
    return Array.isArray(ctx.name) ? ctx.name.join(', ') : ctx.name;
}

class RequestPermissionEvaluator implements INarrowablePermissionEvaluator {
    protected options: BuildRequestActorOptions;

    protected request: Request;

    protected grants: PermissionPolicyBinding[];

    protected evaluator: Promise<IPermissionEvaluator> | undefined;

    constructor(request: Request, options: BuildRequestActorOptions, grants: PermissionPolicyBinding[]) {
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
            const identity = useRequestIdentity(this.request);
            const evaluator = catalog.createEvaluator({
                identity: identity ? { ...identity } : undefined,
                grants: identity ? this.grants.map(toAuthorizationGrant) : undefined,
            });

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

    narrowGrants(grants: PermissionPolicyBinding[]) : IPermissionEvaluator {
        return new RequestPermissionEvaluator(
            this.request,
            this.options,
            this.grants.filter((own) => grants.some((named) => isSameGrant(named, own))),
        );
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

    const grants = options.grants ?? [];
    const actor: ActorContext<ActorIdentity> = {
        permissionEvaluator: new RequestPermissionEvaluator(request, options, grants),
        get identity() {
            return useRequestIdentity(request);
        },
        grants: async () => grants,
    };

    actors.set(request, actor);

    return actor;
}
