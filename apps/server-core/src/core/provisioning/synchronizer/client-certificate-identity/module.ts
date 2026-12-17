/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, ClientCertificateIdentity, TrustAnchor } from '@authup/core-kit';
import { AuthupError, EntityConflictError, ValidationError } from '@authup/errors';
import type { IClientCertificateIdentityRepository } from '../../../entities/client-certificate-identity/types.ts';
import { assertCertificateValueOwner } from '../../../client-certificate/index.ts';
import { resolveProvisioningCertificateValue } from '../../entities/client-certificate-identity/index.ts';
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
     * An identity is its anchor, type and value, so there is nothing a `merge`
     * or a `replace` could change on an existing one.
     *
     * The removals are left to the final step: a pass that fails must not
     * take away the certificate a client signs in with, which would also put
     * it back on the URI SAN rule. An addition that fails costs no other one,
     * since a createOnly client is never bound again. A value that is taken until a removal of the same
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
     * Answers `false` when the value is free only after the removals.
     */
    protected async add(attributes: Attributes, removals: ClientCertificateIdentity[] = []): Promise<boolean> {
        const client = this.getClient(attributes);
        const { type } = attributes;
        const value = this.resolveValue(attributes);

        // Every addition passes here ahead of the removals.
        this.assertOwner(attributes, value, client);

        const trustAnchor = await this.findTrustAnchor(attributes);

        if (!trustAnchor) {
            throw this.createTrustAnchorMissingError(attributes);
        }

        // A case-insensitive collation answers a value that differs in case,
        // and that is another certificate.
        const rows = await this.repository.findManyBy({
            trustAnchorId: trustAnchor.id,
            type,
            value,
        });

        const isStored = rows.some((row) => row.value === value && row.clientId === client.id);

        if (isStored) {
            return true;
        }

        const removalIds = new Set(removals.map((removal) => removal.id));
        const isTaken = rows.some((row) => !removalIds.has(row.id));

        if (isTaken) {
            throw new EntityConflictError({
                message: `The ${type} '${value}' of ${this.describe(attributes)} is already taken ` +
                    'by another client, or by an identity that differs in letter case only.',
            });
        }

        if (rows.length > 0) {
            return false;
        }

        const entity = this.repository.create({
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            type,
            value,
            realmId: client.realmId,
        });

        await this.repository.transaction(async (repository) => {
            if (!await repository.lockTrustAnchor(trustAnchor.id)) {
                throw this.createTrustAnchorMissingError(attributes);
            }

            await repository.save(entity);
        });

        return true;
    }

    protected async findRemovable(attributes: Attributes): Promise<ClientCertificateIdentity | undefined> {
        const client = this.getClient(attributes);
        const { type } = attributes;
        const value = this.resolveValue(attributes);
        const trustAnchor = await this.findTrustAnchor(attributes);

        // removing an anchor takes its identities along
        if (!trustAnchor) {
            return undefined;
        }

        const rows = await this.repository.findManyBy({
            trustAnchorId: trustAnchor.id,
            type,
            value,
        });

        return rows.find((row) => row.value === value && row.clientId === client.id);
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

    protected resolveValue(attributes: Attributes): string {
        return this.run(attributes, () => resolveProvisioningCertificateValue(attributes.type, attributes.value));
    }

    protected assertOwner(attributes: Attributes, value: string, client: Client): void {
        this.run(attributes, () => assertCertificateValueOwner(attributes.type, value, client.id));
    }

    /**
     * Names the declaration in the message of a check it fails.
     */
    protected run<T>(attributes: Attributes, check: () => T): T {
        try {
            return check();
        } catch (e) {
            throw new ValidationError({
                message: `${Error.isError(e) ? e.message : 'The value is not valid.'} Declared by ${this.describe(attributes)}.`,
                cause: e,
            });
        }
    }

    protected createTrustAnchorMissingError(attributes: Attributes): ValidationError {
        return new ValidationError(`The trust anchor of ${this.describe(attributes)} does not exist in the realm.`);
    }

    protected describe(attributes: Attributes): string {
        const { client, realm } = attributes;

        return `the certificate identity (trust anchor '${attributes.trustAnchor}') ` +
            `of the client '${client?.name}' in the realm '${realm?.name ?? client?.realmId}'`;
    }
}
