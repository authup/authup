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
    AuthZENEvaluationsBatchRequest,
    AuthZENEvaluationsRequest,
    AuthZENEvaluationsResponse,
} from '@authup/access';
import type { APIRequestOptions } from '../../types-base.ts';

export type AuthZENResponseWithMaxAge<T> = {
    data: T,
    /**
     * Seconds until the answer may change, read off the response's
     * `Cache-Control: max-age`. Absent, it holds until the subject's grants
     * change.
     */
    maxAge?: number,
};

export interface IAuthZENAPI {
    /**
     * The AuthZEN metadata `GET /.well-known/authzen-configuration` serves.
     */
    getConfiguration(options?: APIRequestOptions): Promise<AuthZENConfiguration>;

    /**
     * `POST /access/v1/evaluation`: may the subject (an identity of this
     * authup) perform the action (a permission, its owner under
     * `action.properties`) on the resource (`resource.properties` is the
     * record)? Asking about another subject than the caller's own identity
     * needs `permission_check`.
     */
    evaluate(
        payload: AuthZENEvaluationRequest,
        options?: APIRequestOptions,
    ): Promise<AuthZENEvaluationResponse>;

    /**
     * {@link evaluate}, together with how long the decision holds.
     */
    evaluateWithMaxAge(
        payload: AuthZENEvaluationRequest,
        options?: APIRequestOptions,
    ): Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationResponse>>;

    /**
     * `POST /access/v1/evaluations`: the batch form, answered in request
     * order. Without `evaluations` (or with none) it is the single form and
     * answered with one decision, as the spec defines.
     */
    evaluateMany(
        payload: AuthZENEvaluationsBatchRequest,
        options?: APIRequestOptions,
    ): Promise<AuthZENEvaluationsResponse>;
    evaluateMany(
        payload: AuthZENEvaluationsRequest,
        options?: APIRequestOptions,
    ): Promise<AuthZENEvaluationsResponse | AuthZENEvaluationResponse>;

    /**
     * {@link evaluateMany}, together with how long the decisions hold.
     */
    evaluateManyWithMaxAge(
        payload: AuthZENEvaluationsBatchRequest,
        options?: APIRequestOptions,
    ): Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationsResponse>>;
    evaluateManyWithMaxAge(
        payload: AuthZENEvaluationsRequest,
        options?: APIRequestOptions,
    ): Promise<AuthZENResponseWithMaxAge<AuthZENEvaluationsResponse | AuthZENEvaluationResponse>>;
}
