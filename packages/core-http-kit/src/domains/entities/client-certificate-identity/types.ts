/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IEntitySchemaAPI } from '../../stats/index.ts';
import type { IEntityAPISlim } from '../../types-base.ts';

import type { ClientCertificateIdentity } from '@authup/core-kit';

// Mirrors `ClientCertificateIdentityValidator` mounts in @authup/core-kit.
export type ClientCertificateIdentityCreatePayload = Pick<ClientCertificateIdentity, 'clientId' | 'trustAnchorId'> &
    Partial<Pick<ClientCertificateIdentity, 'subject'>> & {
        /**
         * PEM-encoded certificate to take the subject from, instead of `subject`.
         */
        certificate?: string,
    };

export interface IClientCertificateIdentityAPI extends IEntityAPISlim<
    ClientCertificateIdentity,
    ClientCertificateIdentityCreatePayload
>,
    IEntitySchemaAPI {}
