/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

export const AUTHZEN_EVALUATION_PATH = 'access/v1/evaluation';

export const AUTHZEN_EVALUATIONS_PATH = 'access/v1/evaluations';

export const AUTHZEN_CONFIGURATION_PATH = '.well-known/authzen-configuration';

/**
 * How many evaluations one batch may carry. The spec names no bound; authup
 * refuses a larger batch, and a client splits one at it.
 */
export const AUTHZEN_EVALUATIONS_MAX = 64;

/**
 * How a batch is evaluated (`options.evaluations_semantic`): every entry, or
 * up to the first deny or the first permit.
 */
export enum AuthZENEvaluationsSemantic {
    EXECUTE_ALL = 'execute_all',
    DENY_ON_FIRST_DENY = 'deny_on_first_deny',
    PERMIT_ON_FIRST_PERMIT = 'permit_on_first_permit',
}

export const AUTHZEN_DECISION_POINT_TIMEOUT_DEFAULT = 2_000;

export const AUTHZEN_DECISION_POINT_CACHE_SIZE_DEFAULT = 1_000;

/**
 * The shortest time (ms) an answer built from a decision is reported current
 * for, and the time after which one built from a failed request is retried,
 * as for a `remote` policy.
 */
export const AUTHZEN_DECISION_POINT_LIFETIME_MIN = 60_000;
