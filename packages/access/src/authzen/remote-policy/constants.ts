/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The type of a policy whose decision an AuthZEN policy decision point makes.
 */
export const REMOTE_POLICY_TYPE = 'remote';

export const REMOTE_POLICY_TIMEOUT_DEFAULT = 2_000;

export const REMOTE_POLICY_CACHE_SIZE = 1_000;

/**
 * How many endpoint clients an evaluator keeps; the least recently used
 * one is dropped beyond it.
 */
export const REMOTE_POLICY_CLIENT_CACHE_SIZE = 100;

/**
 * The shortest time (ms) an answer built from a fresh remote decision is
 * reported current for, and the time after which an answer built from a failed
 * one is retried. A remote decision can change at any moment, so the answer
 * must expire; without a floor an endpoint without a cache would be asked
 * again at once by every client refreshing the expired answer.
 */
export const REMOTE_POLICY_DECISION_LIFETIME_MIN = 60_000;

/**
 * How long (ms) an endpoint that did not answer about a subject is not asked
 * about that subject again, so a list of rows or a batch waits out one
 * timeout instead of one per evaluation.
 */
export const REMOTE_POLICY_OUTAGE_LIFETIME = 5_000;

/**
 * The credential fields of authup's records: never sent to a decision point,
 * on any host. A host adds the fields it withholds from reads
 * (`withheldProperties`).
 */
export const REMOTE_POLICY_PROPERTIES_WITHHELD : readonly string[] = ['password', 'secret', 'clientSecret'];
