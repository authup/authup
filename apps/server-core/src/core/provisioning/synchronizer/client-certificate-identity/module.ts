/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import { AuthupError, EntityConflictError, ValidationError } from '@authup/errors';
import type { IClientCertificateIdentityRepository } from '../../../entities/client-certificate-identity/types.ts';
import { resolveProvisioningCertificateSubject } from '../../entities/client-certificate-identity/index.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../entities/client-certificate-identity/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import type { ClientCertificateIdentityProvisioningSynchronizerContext } from './types.ts';

export class ClientCertificateIdentityProvisioningSynchronizer
    extends BaseProvisioningSynchronizer<ClientCertificateIdentityProvisioningEntity> {
    protected repository: IClientCertificateIdentityRepository;

    protected trustAnchorRepository: ClientCertificateIdentityProvisioningSynchronizerContext['trustAnchorRepository'];

    constructor(ctx: ClientCertificateIdentityProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.trustAnchorRepository = ctx.trustAnchorRepository;
    }

    /**
     * An identity is its anchor and its subject, so there is nothing a `merge`
     * or a `replace` could change on an existing one.
     */
    async synchronize(
        input: ClientCertificateIdentityProvisioningEntity,
    ): Promise<ClientCertificateIdentityProvisioningEntity> {
        const { client } = input.attributes;

        if (!client) {
            throw new AuthupError('A certificate identity can only be provisioned for a client.');
        }

        const isAbsent = normalizeEntityProvisioningStrategy(input.strategy).type === ProvisioningEntityStrategyType.ABSENT;
        const subject = this.resolveSubject(input.attributes);
        const trustAnchor = await this.findTrustAnchor(input.attributes);

        if (!trustAnchor) {
            // removing an anchor takes its identities along
            if (isAbsent) {
                return input;
            }

            throw new ValidationError(`The trust anchor of ${this.describe(input.attributes)} does not exist in the realm.`);
        }

        // A case-insensitive collation answers a subject that differs in case,
        // and that is another certificate.
        const rows = await this.repository.findManyBy({ trustAnchorId: trustAnchor.id, subject });
        const entity = rows.find((row) => row.subject === subject && row.clientId === client.id);

        if (isAbsent) {
            if (entity) {
                await this.repository.remove(entity);
            }

            return input;
        }

        if (entity) {
            return input;
        }

        if (rows.length > 0) {
            throw new EntityConflictError({
                message: `The subject '${subject}' of ${this.describe(input.attributes)} is already taken ` +
                    'by another client, or by an identity that differs in letter case only.',
            });
        }

        await this.repository.save(this.repository.create({
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            subject,
            realmId: client.realmId,
        }));

        return input;
    }

    protected async findTrustAnchor(
        attributes: ClientCertificateIdentityProvisioningEntity['attributes'],
    ): Promise<TrustAnchor | null> {
        return this.trustAnchorRepository.findOneBy({
            name: attributes.trustAnchor.trim().toLowerCase(),
            realmId: attributes.client?.realmId,
        });
    }

    protected resolveSubject(attributes: ClientCertificateIdentityProvisioningEntity['attributes']): string {
        try {
            return resolveProvisioningCertificateSubject(attributes.subject);
        } catch (e) {
            throw new ValidationError({
                message: `${Error.isError(e) ? e.message : 'The certificate subject is not valid.'} Declared by ${this.describe(attributes)}.`,
                cause: e,
            });
        }
    }

    protected describe(attributes: ClientCertificateIdentityProvisioningEntity['attributes']): string {
        const { client, realm } = attributes;

        return `the certificate identity (trust anchor '${attributes.trustAnchor}') ` +
            `of the client '${client?.name}' in the realm '${realm?.name ?? client?.realmId}'`;
    }
}
