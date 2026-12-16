/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Logger } from '@authup/server-kit';
import type { IClientCertificateIdentityRepository } from '../../../entities/client-certificate-identity/types.ts';
import type { IEventService } from '../../../entities/event/types.ts';
import type { ITrustAnchorRepository } from '../../../entities/trust-anchor/types.ts';

export type TrustAnchorProvisioningSynchronizerContext = {
    repository: ITrustAnchorRepository,

    /**
     * Answers whether an `absent` anchor is still in use.
     */
    certificateIdentityRepository: Pick<IClientCertificateIdentityRepository, 'findManyBy'>,

    /**
     * Records each write, as trust anchors have no entity subscriber.
     */
    eventService: Pick<IEventService, 'record'>,

    logger: Logger,
};
