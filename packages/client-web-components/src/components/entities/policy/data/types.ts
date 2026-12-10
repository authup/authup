/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { GeneratedFieldKind } from '../generated/types.ts';

/**
 * How a policy-data key is entered: a generated value field, the record
 * acted on as a JSON object, the names of the keys a write touches, or an
 * instant.
 */
export type PolicyDataFieldKind = GeneratedFieldKind | 'record' | 'recordKeys' | 'dateTime';

/**
 * One data key the policies bound to a permission read.
 */
export type PolicyDataField = {
    key: string,
    kind: PolicyDataFieldKind,
    /** The allowed values of an `enum` field. */
    values?: string[],
};

/**
 * A node of a policy tree as `GET /policies/:id/expanded` answers it.
 */
export type PolicyDataTreeNode = {
    type: string,
    children?: PolicyDataTreeNode[] | null,
};
