/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { AttributeKind, AttributeValue, AttributeValueType } from '@authup/core-kit';

export type AttributeRow = {
    name: string,
    kind: `${AttributeKind}`,
    valueType: `${AttributeValueType}`,
    value: AttributeValue,
};

/**
 * A row of an attribute store's side table as stored: the canonical text
 * of its value, its type and the hash a filter compares.
 */
export type AttributeStoreRow = {
    id: string,
    name: string,
    kind: `${AttributeKind}`,
    valueType: `${AttributeValueType}`,
    value: string | null,
    valueHash?: string | null,
    realmId: string | null,
};
