/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    AuthZENConfiguration,
    AuthZENEvaluationRequest,
    AuthZENEvaluationResponse,
    AuthZENEvaluationsRequest,
    AuthZENEvaluationsResponse,
} from '@authup/access';
import { AUTHZEN_EVALUATIONS_PATH, AUTHZEN_EVALUATION_PATH } from '@authup/access';
import {
    DBody,
    DConsumes,
    DContext,
    DController,
    DGet,
    DPost,
    DTags,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import type { AuthZENService } from '../../../../../core/index.ts';
import { resolveURL } from '../../../../../utils/index.ts';
import { ForceLoggedInMiddleware } from '../../../middleware/index.ts';
import { buildActorContext } from '../../../request/index.ts';

export type AuthZENControllerContext = {
    service: AuthZENService,
    publicUrl: string,
};

const REQUEST_ID_MAX_LENGTH = 256;

/**
 * authup's AuthZEN 1.0 policy decision point (#4074). The answers are the
 * spec's bare shapes, never the entity envelope, and keyed in its own
 * snake_case. Who may ask about whom is the permission checker's gate
 * (`AuthZENService`).
 */
@DTags('auth')
@DController('')
export class AuthZENController {
    protected ctx: AuthZENControllerContext;

    constructor(ctx: AuthZENControllerContext) {
        this.ctx = ctx;
    }

    @DGet('/.well-known/authzen-configuration', [])
    async configuration(): Promise<AuthZENConfiguration> {
        return {
            policy_decision_point: this.ctx.publicUrl,
            access_evaluation_endpoint: resolveURL(this.ctx.publicUrl, AUTHZEN_EVALUATION_PATH),
            access_evaluations_endpoint: resolveURL(this.ctx.publicUrl, AUTHZEN_EVALUATIONS_PATH),
        };
    }

    @DPost('/access/v1/evaluation', [ForceLoggedInMiddleware])
    @DConsumes('application/json')
    async evaluate(
        @DBody() data: AuthZENEvaluationRequest,
        @DContext() event: IAppEvent,
    ): Promise<AuthZENEvaluationResponse> {
        const result = await this.ctx.service.evaluate(data, buildActorContext(event));

        this.decorate(event, result.expiresAt);

        return result.data;
    }

    @DPost('/access/v1/evaluations', [ForceLoggedInMiddleware])
    @DConsumes('application/json')
    async evaluateMany(
        @DBody() data: AuthZENEvaluationsRequest,
        @DContext() event: IAppEvent,
    ): Promise<AuthZENEvaluationsResponse | AuthZENEvaluationResponse> {
        const result = await this.ctx.service.evaluateMany(data, buildActorContext(event));

        this.decorate(event, result.expiresAt);

        return result.data;
    }

    /**
     * The request's `X-Request-ID` comes back (the spec's MUST), and the
     * answer's expiry rides `max-age` as on `POST /authorization/check`.
     */
    protected decorate(event: IAppEvent, expiresAt: Date | undefined) {
        const requestId = event.request.headers.get('x-request-id');

        if (requestId && requestId.length <= REQUEST_ID_MAX_LENGTH) {
            event.response.headers.set('x-request-id', requestId);
        }

        if (expiresAt) {
            const maxAge = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));

            event.response.headers.set('cache-control', `private, no-cache, max-age=${maxAge}`);
        } else {
            event.response.headers.set('cache-control', 'private, no-cache');
        }
    }
}
