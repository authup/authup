/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Policy } from '../policy/index.ts';
import type { Realm } from '../realm/index.ts';
import type { AttributeKind, AttributeValue, AttributeValueType } from '../attribute/index.ts';

export interface PolicyAttribute {
    id: string;

    name: string;

    kind: `${AttributeKind}`;

    valueType: `${AttributeValueType}`;

    value: AttributeValue;

    // ------------------------------------------------------------------

    realmId: Policy['id'] | null;

    realm: Realm | null;

    // ------------------------------------------------------------------

    policyId: Policy['id'];

    policy: Policy;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;
}
