/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import '../../client-certificate/reflect.ts';
import {
    BuiltInPolicyType,
    appendQueryConditions,
    evaluateRecord,
    evaluateRecordOneOf,
    reachesRecordOneOf,
} from '@authup/access';
import { ClientCertificateIdentityValidator, PermissionName } from '@authup/core-kit';
import type { Client, ClientCertificateIdentity } from '@authup/core-kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { BasicConstraintsExtension } from '@peculiar/x509';
import { inArray } from '@rapiq/core';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import { AbstractEntityService } from '@authup/server-kit';
import {
    assertCertificateDecodable,
    assertCertificateValueOwner,
    canonicalizeCertificateValue,
    parseClientCertificateChain,
    readCertificateValue,
} from '../../client-certificate/index.ts';
import { decodeQuery, redactUnreachedRelations } from '../../query/index.ts';
import type { IClientRepository } from '../client/types.ts';
import { assertTokenExchangeAuthority } from '../client-token-exchange-capability/helpers.ts';
import type { IClientTokenExchangeCapabilityRepository } from '../client-token-exchange-capability/types.ts';
import { clientCertificateIdentitySchema } from './schema.ts';
import type { IClientCertificateIdentityRepository, IClientCertificateIdentityService } from './types.ts';

const READ_PERMISSION_NAMES = [
    PermissionName.CLIENT_READ,
    PermissionName.CLIENT_UPDATE,
    PermissionName.CLIENT_DELETE,
];

export type ClientCertificateIdentityServiceContext = {
    repository: IClientCertificateIdentityRepository;
    clientRepository: Pick<IClientRepository, 'findOneBy' | 'findManyBy'>;
    tokenExchangeCapabilityRepository: Pick<IClientTokenExchangeCapabilityRepository, 'findManyBy'>;
};

export class ClientCertificateIdentityService extends AbstractEntityService implements IClientCertificateIdentityService {
    protected repository: IClientCertificateIdentityRepository;

    protected clientRepository: Pick<IClientRepository, 'findOneBy' | 'findManyBy'>;

    protected tokenExchangeCapabilityRepository: Pick<IClientTokenExchangeCapabilityRepository, 'findManyBy'>;

    protected validator: ClientCertificateIdentityValidator;

    constructor(ctx: ClientCertificateIdentityServiceContext) {
        super();
        this.repository = ctx.repository;
        this.clientRepository = ctx.clientRepository;
        this.tokenExchangeCapabilityRepository = ctx.tokenExchangeCapabilityRepository;
        this.validator = new ClientCertificateIdentityValidator();
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<ClientCertificateIdentity>> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: READ_PERMISSION_NAMES });

        let parsed = await decodeQuery(query, { schema: clientCertificateIdentitySchema, actor });

        // A grant policy is written against the client, not this row, so
        // naming the realm column keeps it off the identity table: with one,
        // every row is decided below and nothing is pushed down.
        const compiled = await actor.permissionEvaluator.compile({
            name: READ_PERMISSION_NAMES,
            realmAttributeName: 'realmId',
        });

        if (compiled.verdict === 'deny') {
            parsed = appendQueryConditions(parsed, inArray('id', []));
        } else if (compiled.verdict === 'conditional') {
            parsed = appendQueryConditions(parsed, compiled.condition);
        }

        const { data: entities, meta } = await this.repository.findMany(parsed);

        const data = compiled.verdict === 'post' ?
            await this.filterReached(entities, actor) :
            entities;

        return {
            data: await redactUnreachedRelations(data, parsed, clientCertificateIdentitySchema, actor),
            meta,
        };
    }

    async getOne(
        id: string,
        actor: ActorContext,
    ): Promise<ClientCertificateIdentity> {
        await actor.permissionEvaluator.preEvaluateOneOf({ name: READ_PERMISSION_NAMES });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        const client = await this.findClient(entity);

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name: READ_PERMISSION_NAMES,
            realm: client.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: client },
        });

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<ClientCertificateIdentity> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_UPDATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });
        const value = this.resolveValue(validated);

        await this.repository.validateJoinColumns(validated);

        const { client, trustAnchor } = validated;

        if (!client || !trustAnchor) {
            throw new EntityNotFoundError();
        }

        await this.assertClientWritable(client, actor);

        if (trustAnchor.realmId !== client.realmId) {
            throw new ValidationError('The trust anchor belongs to another realm.');
        }

        assertCertificateValueOwner(validated.type, value, client.id);

        const entity = this.repository.create({
            clientId: client.id,
            trustAnchorId: trustAnchor.id,
            type: validated.type,
            value,
            realmId: client.realmId,
        });

        await this.repository.checkUniqueness(entity);

        return this.repository.transaction(async (repository) => {
            // The foreign key alone does not hold off a delete of the anchor,
            // which would cascade to the identity created here.
            if (!await repository.lockTrustAnchor(entity.trustAnchorId)) {
                throw new EntityNotFoundError();
            }

            return repository.save(entity);
        });
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<ClientCertificateIdentity> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.CLIENT_UPDATE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await this.assertClientWritable(await this.findClient(entity), actor);

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    // ------------------------------------------------------------------

    /**
     * An identity decides which certificate logs the client in, so writing one
     * takes what changing the client's `authMethod` does.
     */
    protected async assertClientWritable(client: Client, actor: ActorContext): Promise<void> {
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.CLIENT_UPDATE,
            realm: client.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: client },
        });

        await assertTokenExchangeAuthority(
            actor,
            await this.tokenExchangeCapabilityRepository.findManyBy({ clientId: client.id }),
        );
    }

    protected async findClient(entity: ClientCertificateIdentity): Promise<Client> {
        const client = await this.clientRepository.findOneBy({ id: entity.clientId });

        if (!client) {
            throw new EntityNotFoundError();
        }

        return client;
    }

    protected async filterReached(
        entities: ClientCertificateIdentity[],
        actor: ActorContext,
    ): Promise<ClientCertificateIdentity[]> {
        const clients = await this.clientRepository.findManyBy({ id: [...new Set(entities.map((entity) => entity.clientId))] });
        const reached = new Set<string>();

        for (const client of clients) {
            const isReached = await reachesRecordOneOf(actor.permissionEvaluator, {
                name: READ_PERMISSION_NAMES,
                realm: client.realmId,
                data: { [BuiltInPolicyType.ATTRIBUTES]: client },
            });

            if (isReached) {
                reached.add(client.id);
            }
        }

        return entities.filter((entity) => reached.has(entity.clientId));
    }

    protected resolveValue(
        data: Pick<ClientCertificateIdentity, 'type'> & { value?: string, certificate?: string },
    ): string {
        if (!!data.value === !!data.certificate) {
            throw new ValidationError('Either a value or a certificate must be specified.');
        }

        if (data.value) {
            return canonicalizeCertificateValue(data.type, data.value);
        }

        const [certificate] = parseClientCertificateChain(data.certificate!);

        if (!certificate) {
            throw new ValidationError('The certificate could not be parsed.');
        }

        assertCertificateDecodable(certificate);

        if (certificate.getExtension(BasicConstraintsExtension)?.ca) {
            throw new ValidationError('This is a CA certificate. Paste the client certificate instead.');
        }

        return readCertificateValue(certificate, data.type);
    }
}
