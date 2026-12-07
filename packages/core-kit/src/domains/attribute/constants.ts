/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Who defines an attribute row: authup (a property of its entity) or the
 * operator (free-form data under the entity's `attributes`).
 */
export enum AttributeKind {
    INTERNAL = 'internal',
    CUSTOM = 'custom',
}

/**
 * How an attribute row's text `value` is read back.
 */
export enum AttributeValueType {
    STRING = 'string',
    NUMBER = 'number',
    BOOLEAN = 'boolean',
    JSON = 'json',
    /**
     * A row written before value types existed (#4004): read the way it
     * always was (`deserialize`), typed on its next write.
     */
    LEGACY = 'legacy',
}

/**
 * At most this many custom attributes per entity.
 */
export const ATTRIBUTE_CUSTOM_KEYS_MAX = 100;

/**
 * The stored text of one custom attribute value (its encoded form) is at
 * most this long. A policy, not a storage bound: a custom attribute is a
 * small fact about its entity that authup reads (claims, policies,
 * filters), not storage for another application's data.
 */
export const ATTRIBUTE_VALUE_LENGTH_MAX = 4096;

export const ATTRIBUTE_KEY_LENGTH_MAX = 255;
