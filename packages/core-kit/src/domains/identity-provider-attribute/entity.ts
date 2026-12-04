/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IdentityProvider } from '../identity-provider/index.ts';
import type { Realm } from '../realm/index.ts';
import type { AttributeKind, AttributeValue, AttributeValueType } from '../attribute/index.ts';

export interface IdentityProviderAttribute {
    id: string;

    name: string;

    kind: `${AttributeKind}`;

    valueType: `${AttributeValueType}`;

    value: AttributeValue;

    // ------------------------------------------------------------------

    providerId: IdentityProvider['id'];

    provider: IdentityProvider;

    // ------------------------------------------------------------------

    realmId: Realm['id'] | null;

    realm: Realm | null;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;
}
