/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType, EventScope } from '@authup/core-kit';
import { isObject } from '@authup/kit';
import { OAUTH2_CAPABILITY_MAX_BYTES } from '../../oauth2/capability/constants.ts';
import { EVENT_DIFF_SECRET_KEY_REGEX } from './diff.ts';
import type { EventRecordInput } from './types.ts';

/**
 * The central PII/credential write boundary for event context data.
 *
 * Allowlist-first: only these keys survive, and only with scalar values —
 * objects and arrays are dropped outright, so a nested structure can never
 * smuggle a secret past the boundary (this subsumes a denylist: password,
 * client_secret, code, code_verifier, *token* etc. are simply never listed).
 * jti is an opaque correlation id, not PII (a session id is not listed here:
 * it rides the dedicated `sessionId` column, never the data bag).
 * name / use / status / enabled / force describe key & trust-anchor lifecycle
 * operations (issue #3269) — canonical identifiers and enum/flag metadata,
 * never material. kind is the MFA authenticator kind (totp/email/...).
 * providerId / providerName identify the identity provider on account link &
 * unlink events (plan 091): metadata only, never external tokens.
 * subjectId / subjectKind / audience / capabilities / lifetime describe a
 * token exchange (RFC 8693). The capability entries are the audit trail of
 * what was delegated, so they keep the whole wire form of the `cap` parameter.
 *
 * ENTITY_RECORDED_KEYS adds keys for the events of one entity type only.
 *
 * The single structured exception is `diff` (entity-CRUD bridge): it survives
 * only as a one-level object of `{ next, previous }` scalar pairs, keys
 * re-checked against the diff secret denylist — the write boundary stays the
 * choke point even though buildEntityDiff pre-sanitizes.
 */
const DATA_KEY_ALLOW_LIST = [
    'grantType',
    'scope',
    'responseType',
    'prompt',
    'error',
    'errorCode',
    'reason',
    'clientName',
    'realmName',
    'jti',
    'name',
    'use',
    'status',
    'enabled',
    'force',
    'kind',
    'providerId',
    'providerName',
    'subjectId',
    'subjectKind',
    'audience',
    'capabilities',
    'lifetime',
] as const;

/**
 * Scalar fields a created or deleted row is recorded with, for an entity
 * type whose row says who may sign in: without them a row added and removed
 * again leaves nothing to tell what it admitted. They are allowed for that
 * type alone: the `value` of an attribute must never reach the log.
 */
export const ENTITY_RECORDED_KEYS : Partial<Record<`${EntityType}`, string[]>> = { [EntityType.CLIENT_CERTIFICATE_IDENTITY]: ['type', 'value'] };

const DATA_VALUE_MAX_LENGTH = 512;

const DATA_VALUE_MAX_LENGTHS : Partial<Record<(typeof DATA_KEY_ALLOW_LIST)[number], number>> = { capabilities: OAUTH2_CAPABILITY_MAX_BYTES };

function isDiffScalar(value: unknown): value is string | number | boolean | null {
    return value === null ||
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean';
}

function truncateDiffScalar(
    value: string | number | boolean | null,
): string | number | boolean | null {
    if (typeof value === 'string' && value.length > DATA_VALUE_MAX_LENGTH) {
        return value.substring(0, DATA_VALUE_MAX_LENGTH);
    }

    return value;
}

function sanitizeDiff(input: unknown): Record<string, any> | null {
    if (!isObject(input)) {
        return null;
    }

    const output: Record<string, any> = {};

    for (const [key, entry] of Object.entries(input)) {
        if (EVENT_DIFF_SECRET_KEY_REGEX.test(key) || !isObject(entry)) {
            continue;
        }

        const { next, previous } = entry;

        if (!isDiffScalar(next) || !isDiffScalar(previous)) {
            continue;
        }

        output[key] = {
            next: truncateDiffScalar(next),
            previous: truncateDiffScalar(previous),
        };
    }

    if (Object.keys(output).length === 0) {
        return null;
    }

    return output;
}

export function sanitizeEventData(
    input?: Record<string, any> | null,
    event?: Pick<EventRecordInput, 'scope' | 'refType'>,
): Record<string, any> | null {
    if (!input) {
        return null;
    }

    const recordedKeys = event?.scope === EventScope.ENTITY ?
        ENTITY_RECORDED_KEYS[event.refType as `${EntityType}`] ?? [] :
        [];
    const maxLengths: Record<string, number | undefined> = DATA_VALUE_MAX_LENGTHS;
    const output: Record<string, any> = {};

    for (const key of [...DATA_KEY_ALLOW_LIST, ...recordedKeys]) {
        const value = input[key];

        if (typeof value === 'string') {
            const maxLength = maxLengths[key] ?? DATA_VALUE_MAX_LENGTH;

            output[key] = value.length > maxLength ?
                value.substring(0, maxLength) :
                value;
        } else if (typeof value === 'number' || typeof value === 'boolean') {
            output[key] = value;
        }
    }

    const diff = sanitizeDiff(input.diff);

    if (diff) {
        output.diff = diff;
    }

    if (Object.keys(output).length === 0) {
        return null;
    }

    return output;
}
