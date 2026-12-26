/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType } from '@authup/access';
import type { EntityAttributeInput } from './types.ts';

/**
 * The record a grant policy judges a custom attribute row by: the user or
 * role owning it, with the row under `attributes`. The policy is written
 * against the owner, so on the bare row its predicates would read the
 * attribute's own columns.
 */
export function buildAttributeOwnerRecord<T extends Record<string, any>>(
    owner: T,
    row: EntityAttributeInput,
): T & { attributes: Record<string, unknown> } {
    return { ...owner, attributes: { [row.name]: row.value } };
}

/**
 * The policy data of a row handed out: the attribute is the one field of the
 * owner it discloses.
 */
export function buildAttributeReadData(owner: Record<string, any>, row: EntityAttributeInput): Record<string, any> {
    return {
        [BuiltInPolicyType.ATTRIBUTES]: buildAttributeOwnerRecord(owner, row),
        [BuiltInPolicyType.ATTRIBUTE_NAMES]: [`attributes.${row.name}`],
    };
}
