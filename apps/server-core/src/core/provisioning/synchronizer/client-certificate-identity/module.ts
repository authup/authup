/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import { AuthupError, EntityConflictError, ValidationError } from '@authup/errors';
import type { IClientCertificateIdentityRepository } from '../../../entities/client-certificate-identity/types.ts';
import { resolveProvisioningCertificateSubject } from '../../entities/client-certificate-identity/index.ts';
import type { ClientCertificateIdentityProvisioningEntity } from '../../entities/client-certificate-identity/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import type { ProvisioningSynchronizeContext } from '../../types.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import type { ClientCertificateIdentityProvisioningSynchronizerContext } from './types.ts';

type Attributes = ClientCertificateIdentityProvisioningEntity['attributes'];

export class ClientCertificateIdentityProvisioningSynchronizer
    extends BaseProvisioningSynchronizer<ClientCertificateIdentityProvisioningEntity> {
    protected repository: IClientCertificateIdentityRepository;

    protected trustAnchorRepository: ClientCertificateIdentityProvisioningSynchronizerContext['trustAnchorRepository'];

    constructor(ctx: ClientCertificateIdentityProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.trustAnchorRepository = ctx.trustAnchorRepository;
    }

    async synchronize(
        input: ClientCertificateIdentityProvisioningEntity,
        context?: ProvisioningSynchronizeContext,
    ): Promise<ClientCertificateIdentityProvisioningEntity> {
        await this.synchronizeMany([input], context);

        return input;
    }

    /**
     * An identity is its anchor and its subject, so there is nothing a `merge`
     * or a `replace` could change on an existing one.
     *
     * The removals are left to the final step: a pass that fails must not
     * take away the certificate a client signs in with, which would also put
     * it back on the URI SAN rule. An addition that fails costs no other one,
     * since a createOnly client is never bound again. A subject that is taken until a removal of the same
     * pass (it moves between clients, or differs in letter case only, which
     * the unique index of mysql ignores) is added behind the removals.
     */
    override async synchronizeMany(
        inputs: ClientCertificateIdentityProvisioningEntity[],
        context?: ProvisioningSynchronizeContext,
    ): Promise<ClientCertificateIdentityProvisioningEntity[]> {
        const additions: Attributes[] = [];
        const waiting: Attributes[] = [];
        const removals: ClientCertificateIdentity[] = [];
        const errors: unknown[] = [];

        for (const input of inputs) {
            if (normalizeEntityProvisioningStrategy(input.strategy).type !== ProvisioningEntityStrategyType.ABSENT) {
                additions.push(input.attributes);

                continue;
            }

            try {
                const entity = await this.findRemovable(input.attributes);

                if (entity) {
                    removals.push(entity);
                }
            } catch (e) {
                errors.push(e);
            }
        }

        await this.addMany(additions, errors, removals, waiting);

        if (errors.length > 0) {
            throw errors[0];
        }

        if (removals.length > 0) {
            await this.finalize(() => this.replace(removals, waiting), context);
        }

        return inputs;
    }

    protected async replace(removals: ClientCertificateIdentity[], additions: Attributes[]): Promise<void> {
        for (const entity of removals) {
            await this.repository.remove(entity);
        }

        const errors: unknown[] = [];

        await this.addMany(additions, errors);

        if (errors.length > 0) {
            throw errors[0];
        }
    }

    protected async addMany(
        additions: Attributes[],
        errors: unknown[],
        removals: ClientCertificateIdentity[] = [],
        waiting: Attributes[] = [],
    ): Promise<void> {
        for (const attributes of additions) {
            try {
                if (!await this.add(attributes, removals)) {
                    waiting.push(attributes);
                }
            } catch (e) {
                errors.push(e);
            }
        }
    }

    /**
     * Answers `false` when the subject is free only after the removals.
     */
    protected async add(attributes: Attributes, removals: ClientCertificateIdentity[] = []): Promise<boolean> {
        const client = this.getClient(attributes);
        const subject = this.resolveSubject(attributes);
        const trustAnchor = await this.findTrustAnchor(attributes);

        if (!trustAnchor) {
            throw new ValidationError(`The trust anchor of ${this.describe(attributes)} does not exist in the realm.`);
        }

        // A case-insensitive collation answers a subject that differs in case,
        // and that is another certificate.
        const rows = await this.repository.findManyBy({ trustAnchorId: trustAnchor.id, subject });

        const isStored = rows.some((row) => row.subject === subject && row.clientId === client.id);

        if (isStored) {
            return true;
        }

        const removalIds = new Set(removals.map((removal) => removal.id));
        const isTaken = rows.some((row) => !removalIds.has(row.id));

        if (isTaken) {
            throw new EntityConflictError({
                message: `The subject '${subject}' of ${this.describe(attributes)} is already taken ` +
                    'by another client, or by an identity that differs in letter case only.',
            });
        }

        if (rows.length > 0) {
            return false;
        }

        await this.repository.save(this.repository.create({
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            subject,
            realmId: client.realmId,
        }));

        return true;
    }

    protected async findRemovable(attributes: Attributes): Promise<ClientCertificateIdentity | undefined> {
        const client = this.getClient(attributes);
        const subject = this.resolveSubject(attributes);
        const trustAnchor = await this.findTrustAnchor(attributes);

        // removing an anchor takes its identities along
        if (!trustAnchor) {
            return undefined;
        }

        const rows = await this.repository.findManyBy({ trustAnchorId: trustAnchor.id, subject });

        return rows.find((row) => row.subject === subject && row.clientId === client.id);
    }

    protected getClient(attributes: Attributes): Client {
        if (!attributes.client) {
            throw new AuthupError('A certificate identity can only be provisioned for a client.');
        }

        return attributes.client;
    }

    protected async findTrustAnchor(
        attributes: Attributes,
    ): Promise<TrustAnchor | null> {
        return this.trustAnchorRepository.findOneBy({
            name: attributes.trustAnchor.trim().toLowerCase(),
            realmId: attributes.client?.realmId,
        });
    }

    protected resolveSubject(attributes: Attributes): string {
        try {
            return resolveProvisioningCertificateSubject(attributes.subject);
        } catch (e) {
            throw new ValidationError({
                message: `${Error.isError(e) ? e.message : 'The certificate subject is not valid.'} Declared by ${this.describe(attributes)}.`,
                cause: e,
            });
        }
    }

    protected describe(attributes: Attributes): string {
        const { client, realm } = attributes;

        return `the certificate identity (trust anchor '${attributes.trustAnchor}') ` +
            `of the client '${client?.name}' in the realm '${realm?.name ?? client?.realmId}'`;
    }
}
