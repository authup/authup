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
    /**
     * The keys of a `record` field its attributes policies read, typed by
     * their resource: one input each instead of the JSON object. A dotted
     * key is a path into the record.
     */
    fields?: PolicyDataField[],
};

/**
 * A node of a policy tree as `GET /policies/:id/expanded` answers it.
 */
export type PolicyDataTreeNode = {
    type: string,
    children?: PolicyDataTreeNode[] | null,
    /** The resource an attributes policy reads. */
    resource?: string | null,
    /** The query of an attributes policy. */
    query?: unknown,
};

/**
 * What the attributes policies of the trees read of the record: the keys
 * of their queries, and the one resource they all name (none when they
 * name none or several).
 */
export type PolicyDataRecordReads = {
    resource?: string,
    keys: string[],
};
