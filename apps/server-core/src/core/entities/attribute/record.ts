/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, readQueryKeys } from '@authup/access';
import type { IQuery } from '@rapiq/core';
import type { EntityAttributeInput } from './types.ts';

/**
 * The policy data a grant on users or roles judges a custom attribute row by.
 * Its policy is written against the owner, so the record is the owner with the
 * row under `attributes`: on the bare row its predicates would read the
 * attribute's own columns. The attribute is the one field read or written, so
 * it is the name given; the owner's columns are context. A list adds the keys
 * its `query` filters and sorts by, since a match tells their value.
 */
export function buildAttributePolicyData(owner: Record<string, any>, row: EntityAttributeInput, query?: IQuery): Record<string, any> {
    return {
        [BuiltInPolicyType.ATTRIBUTES]: { ...owner, attributes: { [row.name]: row.value } },
        [BuiltInPolicyType.ATTRIBUTE_NAMES]: [`attributes.${row.name}`, ...(query ? readQueryKeys(query) : [])],
    };
}
