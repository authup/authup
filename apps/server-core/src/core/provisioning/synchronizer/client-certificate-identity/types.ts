/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity } from '@authup/core-kit';
import type { IClientCertificateIdentityRepository } from '../../../entities/client-certificate-identity/types.ts';
import type { ITrustAnchorRepository } from '../../../entities/trust-anchor/types.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../entities/client-certificate-identity/index.ts';

/**
 * An addition whose value is free only after the removals of the pass.
 */
export type ClientCertificateIdentityWaitingAddition = {
    attributes: ClientCertificateIdentityProvisioningEntity['attributes'],
    trustAnchorId: string,
    value: string,

    /**
     * The rows to be removed that hold the value.
     */
    blockedBy: string[],
};

/**
 * What a pass leaves to its final step.
 */
export type ClientCertificateIdentityPlan = {
    /**
     * The rows to remove, by their id.
     */
    removals: Map<string, ClientCertificateIdentity>,
    waiting: ClientCertificateIdentityWaitingAddition[],
};

export type ClientCertificateIdentityProvisioningSynchronizerContext = {
    repository: IClientCertificateIdentityRepository,
    trustAnchorRepository: Pick<ITrustAnchorRepository, 'findOneBy'>,
};
