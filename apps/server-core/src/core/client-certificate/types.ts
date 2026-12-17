/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { X509Certificate } from '@peculiar/x509';
import type { Client } from '@authup/core-kit';
import type { IClientCertificateIdentityRepository, ITrustAnchorRepository } from '../entities/index.ts';

/**
 * Runtime-neutral evidence derived from the certificate used in the external
 * client-facing TLS handshake. `chain` excludes the leaf and is ordered as it
 * appeared on the wire when the forwarding format preserves that order.
 */
export type ClientCertificateEvidence = {
    certificate: X509Certificate,
    chain: X509Certificate[],
    thumbprint: string,
};

export type ClientCertificateValidatorContext = {
    trustAnchorRepository: Pick<ITrustAnchorRepository, 'findManyBy'>,
    identityRepository: Pick<IClientCertificateIdentityRepository, 'findManyBy'>,
    crypto?: Crypto,
};

export interface IClientCertificateValidator {
    validateForBinding(evidence: ClientCertificateEvidence): void;
    validateForAuthentication(
        client: Pick<Client, 'id' | 'realmId'>,
        evidence: ClientCertificateEvidence,
    ): Promise<void>;

    /**
     * The client of the realm whose certificate identity the evidence proves,
     * `null` when none or more than one does. Whether that client may log in
     * (active, `authMethod`) is the caller's check.
     */
    resolveClientId(
        realmId: string,
        evidence: ClientCertificateEvidence,
    ): Promise<string | null>;
}
