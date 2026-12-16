/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { TrustAnchor } from '@authup/core-kit';
import { EntityConflictError, ValidationError } from '@authup/errors';
import { pickRecord } from '@authup/kit';
import type { X509Certificate } from 'node:crypto';
import type { ITrustAnchorRepository } from '../../../entities/trust-anchor/types.ts';
import { parseCertificateChain } from '../../../key/index.ts';
import type { TrustAnchorProvisioningEntity } from '../../entities/trust-anchor/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import type { TrustAnchorProvisioningSynchronizerContext } from './types.ts';

type Attributes = TrustAnchorProvisioningEntity['attributes'];

export class TrustAnchorProvisioningSynchronizer extends BaseProvisioningSynchronizer<TrustAnchorProvisioningEntity> {
    protected repository: ITrustAnchorRepository;

    protected certificateIdentityRepository: TrustAnchorProvisioningSynchronizerContext['certificateIdentityRepository'];

    constructor(ctx: TrustAnchorProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.certificateIdentityRepository = ctx.certificateIdentityRepository;
    }

    async synchronize(input: TrustAnchorProvisioningEntity): Promise<TrustAnchorProvisioningEntity> {
        this.canonicalizeName(input.attributes);

        const strategy = normalizeEntityProvisioningStrategy(input.strategy);
        const entity = await this.repository.findOneBy({
            name: input.attributes.name,
            realmId: input.attributes.realmId,
        });

        if (strategy.type === ProvisioningEntityStrategyType.ABSENT) {
            if (entity) {
                await this.assertUnused(entity, input.attributes);
                await this.repository.remove(entity);
            }

            return {
                ...input,
                attributes: entity || input.attributes,
            };
        }

        if (!entity) {
            return { ...input, attributes: await this.create(input.attributes) };
        }

        switch (strategy.type) {
            case ProvisioningEntityStrategyType.MERGE: {
                const declared = strategy.attributes ?
                    pickRecord(input.attributes, strategy.attributes) :
                    input.attributes;

                if (declared.certificate) {
                    this.assertCertificateUnchanged(entity, declared);
                }

                return { ...input, attributes: await this.setEnabled(entity, declared.enabled ?? entity.enabled) };
            }
            case ProvisioningEntityStrategyType.REPLACE:
                this.assertCertificateUnchanged(entity, input.attributes);

                return { ...input, attributes: await this.setEnabled(entity, input.attributes.enabled ?? true) };
        }

        return { ...input, attributes: entity };
    }

    protected async create(attributes: Attributes): Promise<TrustAnchor> {
        const [certificate] = this.parseCertificate(attributes);

        if (!certificate || !certificate.ca) {
            throw new ValidationError(`${this.describe(attributes)} must contain a CA certificate, and it must come first.`);
        }

        return this.repository.save(this.repository.create({
            name: attributes.name,
            certificate: attributes.certificate,
            enabled: attributes.enabled ?? true,
            realmId: attributes.realmId,
        }));
    }

    protected async setEnabled(entity: TrustAnchor, enabled: boolean): Promise<TrustAnchor> {
        if (entity.enabled === enabled) {
            return entity;
        }

        return this.repository.save(this.repository.merge(entity, { enabled }));
    }

    /**
     * A certificate is compared by its content, since a file may hold the
     * same one with other line endings or text around it.
     */
    protected assertCertificateUnchanged(entity: TrustAnchor, attributes: Attributes): void {
        const stored = this.parseCertificate({
            ...attributes,
            name: entity.name,
            certificate: entity.certificate,
        });
        const declared = this.parseCertificate({ ...attributes, name: entity.name });

        const isUnchanged = stored.length === declared.length &&
            stored.every((certificate, index) => certificate.raw.equals(declared[index]!.raw));

        if (!isUnchanged) {
            throw new ValidationError(
                `${this.describe(attributes)} has another certificate than the file declares. ` +
                'The certificate of a trust anchor is immutable: declare a new trust anchor instead.',
            );
        }
    }

    /**
     * The foreign key cascades, so that a realm can be deleted.
     */
    protected async assertUnused(entity: TrustAnchor, attributes: Attributes): Promise<void> {
        const { length: uses } = await this.certificateIdentityRepository.findManyBy({ trustAnchorId: entity.id });

        if (uses > 0) {
            throw new EntityConflictError({ message: `${this.describe(attributes)} is still in use (${uses} reference${uses === 1 ? '' : 's'}) and can not be removed.` });
        }
    }

    protected parseCertificate(attributes: Attributes): X509Certificate[] {
        if (!attributes.certificate) {
            throw new ValidationError(`${this.describe(attributes)} needs a certificate.`);
        }

        try {
            return parseCertificateChain(attributes.certificate);
        } catch {
            throw new ValidationError(`${this.describe(attributes)} has a certificate that could not be parsed.`);
        }
    }

    protected describe(attributes: Attributes): string {
        return `The trust anchor '${attributes.name}' of the realm '${attributes.realm?.name ?? attributes.realmId}'`;
    }
}
