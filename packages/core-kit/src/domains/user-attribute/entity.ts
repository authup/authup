/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { User } from '../user/index.ts';
import type { Realm } from '../realm/index.ts';
import type { AttributeKind, AttributeValue, AttributeValueType } from '../attribute/index.ts';

export interface UserAttribute {
    id: string;

    name: string;

    kind: `${AttributeKind}`;

    valueType: `${AttributeValueType}`;

    value: AttributeValue;

    // ------------------------------------------------------------------

    userId: User['id'];

    user: User;

    realmId: Realm['id'];

    realm: Realm;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;
}
