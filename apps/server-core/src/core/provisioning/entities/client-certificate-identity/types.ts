/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, ClientCertificateIdentity, Realm } from '@authup/core-kit';
import type { BaseProvisioningEntity } from '../types.ts';

export type ClientCertificateIdentityProvisioningEntity = BaseProvisioningEntity<ClientCertificateIdentity> & {
    attributes: {
        /**
         * The name of a trust anchor in the client's realm.
         */
        trustAnchor: string,

        type: ClientCertificateIdentity['type'],

        value: string,

        /**
         * Stamped by the client synchronizer; a file never carries it.
         */
        client?: Client,

        /**
         * Stamped by the client synchronizer; a file never carries it.
         */
        realm?: Realm,
    }
};
