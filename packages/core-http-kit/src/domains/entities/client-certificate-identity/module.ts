/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity } from '@authup/core-kit';
import { EntityAPISlim } from '../../entity-api-slim.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { ClientCertificateIdentityCreatePayload, IClientCertificateIdentityAPI } from './types.ts';

export class ClientCertificateIdentityAPI
    extends EntityAPISlim<ClientCertificateIdentity, ClientCertificateIdentityCreatePayload>
    implements IClientCertificateIdentityAPI {
    constructor(context?: BaseAPIContext) {
        super('client-certificate-identities', context);
    }
}
