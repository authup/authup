/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '../client/index.ts';
import type { Realm } from '../realm/index.ts';
import type { TrustAnchor } from '../trust-anchor/index.ts';
import type { ClientCertificateIdentityType } from './constants.ts';

export interface ClientCertificateIdentity {
    id: string;

    type: `${ClientCertificateIdentityType}`;

    /**
     * What the certificate has to carry exactly, in the canonical form of the type.
     */
    value: string;

    // ------------------------------------------------------------------

    trustAnchorId: TrustAnchor['id'];
    trustAnchor: TrustAnchor;

    clientId: Client['id'];
    client: Client;

    realmId: Realm['id'];
    realm: Realm;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;
}
