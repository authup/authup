/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IClientCertificateIdentityRepository } from '../../../entities/client-certificate-identity/types.ts';
import type { ITrustAnchorRepository } from '../../../entities/trust-anchor/types.ts';

export type ClientCertificateIdentityProvisioningSynchronizerContext = {
    repository: IClientCertificateIdentityRepository,
    trustAnchorRepository: Pick<ITrustAnchorRepository, 'findOneBy'>,
};
