/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthZENEvaluationRequest,
    AuthZENEvaluationResponse,
    AuthZENEvaluationsRequest,
    AuthZENEvaluationsResponse,
} from '@authup/access';
import { AuthZENEvaluationsSemantic, BuiltInPolicyType } from '@authup/access';
import { isEntityNotFoundError } from '@authup/errors';
import type { ActorContext } from '@authup/server-kit';
import type { AuthZENServiceContext, AuthZENServiceResult } from './types.ts';
import { AuthZENEvaluationsValidator } from './batch-validator.ts';
import { AuthZENEvaluationValidator } from './validator.ts';

function earliest(a: Date | undefined, b: Date | undefined) : Date | undefined {
    if (!a) {
        return b;
    }

    if (!b) {
        return a;
    }

    return a.getTime() <= b.getTime() ? a : b;
}

/**
 * authup as an AuthZEN 1.0 policy decision point: a thin adapter over the
 * permission checker, so who may ask about whom is decided there alone.
 *
 * - `subject` is an identity of this authup (`user` or `client`, by id),
 *   evaluated as stored, with its grants; asking about anyone but the
 *   caller's own identity needs `permission_check` reaching the subject's
 *   realm.
 * - `action.name` is a permission; `action.properties.realmId` / `clientId`
 *   name the realm and client owning the definition (none: the global one).
 * - `resource.properties` is the record (`attributes`): with it the
 *   permission is evaluated in full, without it as the pre-gate, exactly as
 *   on `POST /permissions/:id/check`. Every `context` key travels as itself.
 *
 * A refusal of the request (no credential, the subject gate, an unknown
 * subject, malformed input) is an HTTP error. A permission that does not
 * exist is a decision: `false`, with the 404 in its context, as the check
 * route embeds it.
 */
export class AuthZENService {
    protected ctx: AuthZENServiceContext;

    protected validator: AuthZENEvaluationValidator;

    protected batchValidator: AuthZENEvaluationsValidator;

    constructor(ctx: AuthZENServiceContext) {
        this.ctx = ctx;
        this.validator = new AuthZENEvaluationValidator();
        this.batchValidator = new AuthZENEvaluationsValidator();
    }

    async evaluate(
        input: Record<string, any>,
        actor: ActorContext,
    ) : Promise<AuthZENServiceResult<AuthZENEvaluationResponse>> {
        const request = await this.validator.run(input);

        return this.decide(request, actor);
    }

    /**
     * The batch form. The top-level `subject`, `action`, `resource` and
     * `context` are defaults an evaluation replaces key by key. Without
     * evaluations the request is a single evaluation and answered as one.
     */
    async evaluateMany(
        input: Record<string, any>,
        actor: ActorContext,
    ) : Promise<AuthZENServiceResult<AuthZENEvaluationsResponse | AuthZENEvaluationResponse>> {
        const batch = await this.batchValidator.run(input) as AuthZENEvaluationsRequest;
        const {
            evaluations,
            options,
            ...defaults
        } = batch;

        if (!evaluations || evaluations.length === 0) {
            return this.evaluate(defaults, actor);
        }

        // every entry is validated before any is evaluated, so a malformed
        // one refuses the request rather than half of it
        const requests : AuthZENEvaluationRequest[] = [];

        for (const entry of evaluations) {
            requests.push(await this.validator.run({ ...defaults, ...entry }));
        }

        const semantic = options?.evaluations_semantic ?? AuthZENEvaluationsSemantic.EXECUTE_ALL;
        const output : AuthZENEvaluationResponse[] = [];

        let expiresAt : Date | undefined;

        for (const request of requests) {
            const result = await this.decide(request, actor);

            output.push(result.data);
            expiresAt = earliest(expiresAt, result.expiresAt);

            if (
                (semantic === AuthZENEvaluationsSemantic.DENY_ON_FIRST_DENY && !result.data.decision) ||
                (semantic === AuthZENEvaluationsSemantic.PERMIT_ON_FIRST_PERMIT && result.data.decision)
            ) {
                break;
            }
        }

        return {
            data: { evaluations: output },
            ...(expiresAt ? { expiresAt } : {}),
        };
    }

    protected async decide(
        request: AuthZENEvaluationRequest,
        actor: ActorContext,
    ) : Promise<AuthZENServiceResult<AuthZENEvaluationResponse>> {
        const data : Record<string, any> = {
            ...request.context,
            [BuiltInPolicyType.IDENTITY]: {
                type: request.subject.type,
                id: request.subject.id,
            },
        };

        if (request.resource.properties) {
            data[BuiltInPolicyType.ATTRIBUTES] = request.resource.properties;
        }

        const owner = request.action.properties as { realmId?: string | null, clientId?: string | null } | undefined;

        const result = await this.ctx.checker.safeCheckDefinition({
            name: request.action.name,
            realmId: owner?.realmId ?? null,
            clientId: owner?.clientId ?? null,
        }, data, actor, { storedIdentity: true });

        const expiry = result.expiresAt ? { expiresAt: result.expiresAt } : {};

        if (result.success) {
            return { data: { decision: true }, ...expiry };
        }

        if (isEntityNotFoundError(result.error)) {
            return {
                data: {
                    decision: false,
                    context: {
                        error: {
                            status: 404,
                            code: result.error.code,
                            message: `The permission ${request.action.name} does not exist.`,
                        },
                    },
                },
            };
        }

        return { data: { decision: false }, ...expiry };
    }
}
