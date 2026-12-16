/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EventName } from '@authup/core-kit';
import type { TrustAnchor } from '@authup/core-kit';
import { ValidationError } from '@authup/errors';
import { pickRecord } from '@authup/kit';
import type { Logger } from '@authup/server-kit';
import type { X509Certificate } from 'node:crypto';
import type { IEventService } from '../../../entities/event/types.ts';
import { assertTrustAnchorUnused, buildTrustAnchorEvent, pickTrustAnchorAuditFields } from '../../../entities/trust-anchor/helpers.ts';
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

    protected eventService: Pick<IEventService, 'record'>;

    protected logger: Logger;

    constructor(ctx: TrustAnchorProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.certificateIdentityRepository = ctx.certificateIdentityRepository;
        this.eventService = ctx.eventService;
        this.logger = ctx.logger;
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
                await assertTrustAnchorUnused(entity, this.certificateIdentityRepository, this.describe(input.attributes));

                const event = buildTrustAnchorEvent(EventName.DELETED, entity);

                await this.repository.remove(entity);
                await this.eventService.record(event);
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

        if (input.attributes.certificate) {
            this.warnAboutCertificate(entity, input.attributes);
        }

        return { ...input, attributes: entity };
    }

    protected async create(attributes: Attributes): Promise<TrustAnchor> {
        const [certificate] = this.parseCertificate(attributes);

        if (!certificate || !certificate.ca) {
            throw new ValidationError(`${this.describe(attributes)} must contain a CA certificate, and it must come first.`);
        }

        const entity = await this.repository.save(this.repository.create({
            name: attributes.name,
            certificate: attributes.certificate,
            enabled: attributes.enabled ?? true,
            realmId: attributes.realmId,
        }));

        await this.eventService.record(buildTrustAnchorEvent(EventName.CREATED, entity));

        return entity;
    }

    protected async setEnabled(entity: TrustAnchor, enabled: boolean): Promise<TrustAnchor> {
        if (entity.enabled === enabled) {
            return entity;
        }

        const previous = pickTrustAnchorAuditFields(entity);
        const saved = await this.repository.save(this.repository.merge(entity, { enabled }));

        await this.eventService.record(buildTrustAnchorEvent(EventName.UPDATED, saved, previous));

        return saved;
    }

    protected assertCertificateUnchanged(entity: TrustAnchor, attributes: Attributes): void {
        if (!this.isCertificateUnchanged(entity, attributes)) {
            throw new ValidationError(
                `${this.describe(attributes)} has another certificate than the file declares. ` +
                'The certificate of a trust anchor is immutable: declare a new trust anchor instead.',
            );
        }
    }

    /**
     * `createOnly` keeps the stored anchor, and the identities the same file
     * declares are then tied to a CA it does not name.
     */
    protected warnAboutCertificate(entity: TrustAnchor, attributes: Attributes): void {
        let isUnchanged = false;

        try {
            isUnchanged = this.isCertificateUnchanged(entity, attributes);
        } catch {
            // a certificate that can not be read is another one
        }

        if (!isUnchanged) {
            this.logger.warn(`${this.describe(attributes)} keeps its stored certificate, which is not the declared one.`);
        }
    }

    /**
     * A certificate is compared by its content, since a file may hold the
     * same one with other line endings or text around it.
     */
    protected isCertificateUnchanged(entity: TrustAnchor, attributes: Attributes): boolean {
        const stored = this.parseCertificate({ ...attributes, certificate: entity.certificate });
        const declared = this.parseCertificate(attributes);

        return stored.length === declared.length &&
            stored.every((certificate, index) => certificate.raw.equals(declared[index]!.raw));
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
