/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, definePolicyData, evaluateRecord } from '@authup/access';
import { ValidatorGroup, isPropertySet, isUUID } from '@authup/kit';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import {
    PermissionName,
    REALM_MASTER_NAME,
    RealmAttributeName,
    RealmValidator,
} from '@authup/core-kit';
import type { Realm } from '@authup/core-kit';
import type { ActorContext, EntityRepositoryFindManyResult, Logger  } from '@authup/server-kit';
import { AbstractEntityService } from '@authup/server-kit';
import type { IRealmProvisioner } from '../../provisioning/types.ts';
import type { IRealmRepository, IRealmService } from './types.ts';
import { decodeQuery } from '../../query/index.ts';
import { realmSchema } from './schema.ts';
import { findOneByIdOrNameKey } from '../id-or-name.ts';

export type RealmServiceContext = {
    repository: IRealmRepository;
    /**
     * Applied in order on realm CREATE (system clients, keys, wildcard
     * provisioning defaults). Never-fail: a provisioner failure is logged
     * and swallowed.
     */
    realmProvisioners?: IRealmProvisioner[];
    logger?: Logger;
};

export class RealmService extends AbstractEntityService implements IRealmService {
    protected repository: IRealmRepository;

    protected validator: RealmValidator;

    protected realmProvisioners?: IRealmProvisioner[];

    protected logger?: Logger;

    constructor(ctx: RealmServiceContext) {
        super();
        this.repository = ctx.repository;
        this.realmProvisioners = ctx.realmProvisioners;
        this.logger = ctx.logger;
        this.validator = new RealmValidator();
    }

    async getMany(
        query: Record<string, any>,
    ): Promise<EntityRepositoryFindManyResult<Realm>> {
        const parsed = await decodeQuery(query, { schema: realmSchema });
        const result = await this.repository.findMany(parsed);

        // a selection naming a setting is answered by the query alone; the
        // decoded default selection names none and gets every stored one
        const settingNames = new Set<string>(Object.values(RealmAttributeName));
        const selectsSetting = !!parsed.fields &&
            parsed.fields.value.some((field) => settingNames.has(field.name));

        if (!selectsSetting) {
            await this.repository.loadSettings(result.data);
        }

        return result;
    }

    async getOne(
        idOrName: string,
    ): Promise<Realm> {
        const entity = await this.repository.findOneByIdOrName(idOrName);

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await this.repository.loadSettings([entity]);

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Realm> {
        const { entity } = await this.save(undefined, data, actor);

        return entity;
    }

    async update(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<Realm> {
        const { entity } = await this.save(idOrName, data, actor, { updateOnly: true });

        return entity;
    }

    async save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options: { updateOnly?: boolean } = {},
    ): Promise<{
        entity: Realm,
        created: boolean
    }> {
        let group: string;

        let entity: Realm | null | undefined;

        if (idOrName) {
            entity = await findOneByIdOrNameKey(idOrName, this.repository, async (key) => {
                const where: Record<string, any> = { ...key };

                return await this.repository.findOneBy(where);
            });

            // Only a NAME key may upsert-create. A uuid key matching neither
            // an id nor a name is a 404 (creating would write a different id).
            if (!entity && (options.updateOnly || isUUID(idOrName))) {
                throw new EntityNotFoundError();
            }
        } else if (options.updateOnly) {
            throw new EntityNotFoundError();
        }

        if (entity) {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.REALM_UPDATE });
            group = ValidatorGroup.UPDATE;
        } else {
            await actor.permissionEvaluator.preEvaluate({ name: PermissionName.REALM_CREATE });
            group = ValidatorGroup.CREATE;
        }

        const validated = await this.validator.run(data, { group });

        await this.repository.validateJoinColumns(validated);

        if (entity) {
            const realmId = entity.id;

            await this.evaluateUpdate(
                actor,
                PermissionName.REALM_UPDATE,
                { ...entity },
                { ...entity, ...validated },
                { realm: () => realmId },
            );

            if (entity.name === REALM_MASTER_NAME && isPropertySet(validated, 'name') && entity.name !== validated.name) {
                throw new ValidationError(`The name of the ${REALM_MASTER_NAME} can not be changed.`);
            }

            entity = this.repository.merge(entity, validated);
            await this.repository.save(entity);

            return {
                entity,
                created: false,
            };
        }

        await actor.permissionEvaluator.evaluate({
            name: PermissionName.REALM_CREATE,
            data: definePolicyData({ [BuiltInPolicyType.ATTRIBUTES]: validated }),
        });

        entity = this.repository.create(validated);
        await this.repository.save(entity);

        // Provision the realm's baseline (system clients, sig + enc keys,
        // wildcard provisioning defaults) via the system-level realm
        // provisioners (NOT the entity services) — they must not be gated
        // on the actor's permissions, since a realm creator may lack e.g.
        // CLIENT_CREATE. Realm creation must stay atomic from the caller's
        // perspective: the realm is already persisted, so a provisioner
        // failure is logged and swallowed (startup provisioning reconciles
        // every realm on the next boot).
        if (this.realmProvisioners) {
            for (const provisioner of this.realmProvisioners) {
                try {
                    await provisioner.ensureForRealm(entity);
                } catch (e) {
                    if (this.logger) {
                        this.logger.warn(
                            `${provisioner.constructor.name} failed for realm ${entity.id}: ${Error.isError(e) ? e.message : String(e)}`,
                        );
                    }
                }
            }
        }

        return {
            entity,
            created: true,
        };
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<Realm> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.REALM_DELETE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        if (entity.builtIn) {
            throw new ValidationError('A built-in realm can not be deleted.');
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.REALM_DELETE,
            realm: entity.id,
            data: { [BuiltInPolicyType.ATTRIBUTES]: entity },
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }
}
