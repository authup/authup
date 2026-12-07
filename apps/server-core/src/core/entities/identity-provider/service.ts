/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    evaluateRecord,
    evaluateRecordOneOf,
} from '@authup/access';
import type { IdentityProvider, IdentityProviderProtocol } from '@authup/core-kit';
import {
    IDENTITY_PROVIDER_PROPERTY_NAMES,
    IDENTITY_PROVIDER_PROPERTY_NAMES_ALL,
    IdentityProviderAttributesValidator,
    IdentityProviderValidator,
    PermissionName,
} from '@authup/core-kit';
import { EntityNotFoundError } from '@authup/errors';
import { ValidatorGroup, isUUID } from '@authup/kit';
import type { ActorContext, EntityRepositoryFindManyResult } from '@authup/server-kit';
import { AbstractEntityService } from '@authup/server-kit';
import { decodeQuery } from '../../query/index.ts';
import { findOneByIdOrNameKey } from '../id-or-name.ts';
import type { IRealmRepository } from '../realm/types.ts';
import { identityProviderSchema } from './schema.ts';
import type { IIdentityProviderRepository, IIdentityProviderService } from './types.ts';

export type IdentityProviderServiceContext = {
    repository: IIdentityProviderRepository,
    realmRepository: Pick<IRealmRepository, 'resolveOrFail'>,
};

const READ_PERMISSION_NAMES = [
    PermissionName.IDENTITY_PROVIDER_READ,
    PermissionName.IDENTITY_PROVIDER_UPDATE,
    PermissionName.IDENTITY_PROVIDER_DELETE,
];

export class IdentityProviderService extends AbstractEntityService implements IIdentityProviderService {
    protected repository: IIdentityProviderRepository;

    protected realmRepository: Pick<IRealmRepository, 'resolveOrFail'>;

    protected validator: IdentityProviderValidator;

    protected attributesValidator: IdentityProviderAttributesValidator;

    constructor(ctx: IdentityProviderServiceContext) {
        super();

        this.repository = ctx.repository;
        this.realmRepository = ctx.realmRepository;
        this.validator = new IdentityProviderValidator();
        this.attributesValidator = new IdentityProviderAttributesValidator();
    }

    /**
     * Deliberately ungated: the hosted login page lists a realm's providers
     * before anyone signs in. The settings are served only when a query
     * asks for them, and the schema gates them per row.
     */
    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<IdentityProvider>> {
        return this.repository.findMany(await decodeQuery(query, {
            schema: identityProviderSchema,
            actor,
        }));
    }

    async getOne(
        idOrName: string,
        actor: ActorContext,
        realmKey?: string,
    ): Promise<IdentityProvider> {
        const entity = await this.repository.findOneByIdOrName(idOrName, realmKey);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name: READ_PERMISSION_NAMES,
            realm: entity.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<IdentityProvider> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<IdentityProvider> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{ entity: IdentityProvider, created: boolean }> {
        let entity: IdentityProvider | null | undefined;

        if (idOrName) {
            // A realm key that does not resolve is refused: dropping the
            // predicate would address a row of whichever realm holds the
            // name. Resolved once, before the id and the name lookup.
            const realm = typeof data.realmId === 'string' ?
                await this.realmRepository.resolveOrFail(data.realmId) :
                undefined;

            if (realm) {
                // a realm named by a (possibly uuid-shaped) name is stored by its id
                data.realmId = realm.id;
            }

            entity = await findOneByIdOrNameKey(idOrName, this.repository, async (key) => {
                const where: Record<string, any> = { ...key };

                if (realm) {
                    return this.repository.findOneBy({ ...where, realmId: realm.id });
                }

                if (where.id) {
                    // A UUID key names one specific row and needs no realm.
                    return this.repository.findOneBy(where);
                }

                // Without a realm a name key addresses the row a create with
                // the same body would write: the actor's realm. An actor
                // without one cannot create here either, so it matches
                // nothing.
                const actorRealmId = this.getActorRealmId(actor);

                return actorRealmId ?
                    this.repository.findOneBy({ ...where, realmId: actorRealmId }) :
                    null;
            });

            // Only a NAME key may upsert-create. A uuid key matching neither
            // an id nor a name is a 404 (creating would write a different id).
            if (!entity && (options.updateOnly || isUUID(idOrName))) {
                throw new EntityNotFoundError();
            }
        } else if (options.updateOnly) {
            throw new EntityNotFoundError();
        }

        let group: string;

        if (entity) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.IDENTITY_PROVIDER_UPDATE });

            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.IDENTITY_PROVIDER_CREATE });

            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });
        const settings = await this.attributesValidator.run(data);

        // A provider is realm-bound, so null is "no value" like an absent
        // key: the actor realm fills it below. Dropping it also keeps the
        // join-column lookup off a null on a non-nullable column.
        if (validated.realmId === null) {
            const input: Partial<IdentityProvider> = validated;

            delete input.realmId;
        }

        await this.repository.validateJoinColumns(validated);

        if (entity) {
            const protocolSwitch = entity.protocol !== validated.protocol;

            // the settings are fields of the provider, so the policy sees the
            // stored ones; this read is evaluated only, never written back
            const stored : Record<string, any> = { ...(await this.repository.findOneById(entity.id) ?? entity) };
            const kept : Record<string, any> = { ...stored };

            if (protocolSwitch) {
                // a switch deletes the settings the new protocol does not name
                const names : readonly string[] = validated.protocol ?
                    IDENTITY_PROVIDER_PROPERTY_NAMES[validated.protocol as IdentityProviderProtocol] :
                    [];

                for (const name of IDENTITY_PROVIDER_PROPERTY_NAMES_ALL) {
                    if (!names.includes(name)) {
                        delete kept[name];
                    }
                }
            }

            await this.evaluateUpdate(
                actor,
                PermissionName.IDENTITY_PROVIDER_UPDATE,
                stored,
                {
                    ...kept,
                    ...settings,
                    ...validated,
                },
                { realm: (row) => row.realmId },
            );

            await this.repository.checkUniqueness(validated, entity);

            entity = this.repository.merge(entity, { ...settings, ...validated });
            entity = await this.repository.save(entity, { protocolSwitch });

            return { entity, created: false };
        }

        if (!validated.realmId) {
            const actorRealmId = this.getActorRealmId(actor);

            if (actorRealmId) {
                validated.realmId = actorRealmId;
            }
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.IDENTITY_PROVIDER_CREATE,
            realm: validated.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: validated },
        });

        await this.repository.checkUniqueness(validated);

        entity = this.repository.create({ ...settings, ...validated });
        entity = await this.repository.save(entity);

        return { entity, created: true };
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<IdentityProvider> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.IDENTITY_PROVIDER_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.IDENTITY_PROVIDER_DELETE,
            realm: entity.realmId,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);

        entity.id = entityId;

        return entity;
    }
}
