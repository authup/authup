/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm } from '../realm/index.ts';
import type { Role } from '../role/index.ts';
import type { AttributeKind, AttributeValue, AttributeValueType } from '../attribute/index.ts';

export interface RoleAttribute {
    id: string;

    name: string;

    kind: `${AttributeKind}`;

    valueType: `${AttributeValueType}`;

    value: AttributeValue;

    // ------------------------------------------------------------------

    roleId: Role['id'];

    role: Role;

    realmId: Realm['id'] | null;

    realm: Realm | null;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;
}
