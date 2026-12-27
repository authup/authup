/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    appendQueryConditions,
    compileQueryReach,
    evaluateRecord,
    evaluateRecordOneOf,
    evaluateRecordUpdate,
    reachesRecordOneOf,
} from '@authup/access';
import { EntityNotFoundError, ValidationError } from '@authup/errors';
import { ValidatorGroup, isObject } from '@authup/kit';
import { inArray } from '@rapiq/core';
import { PermissionName } from '@authup/core-kit';
import type { Role, RoleAttribute } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { EntityRepositoryFindManyResult } from 'repoly';
import { AbstractEntityService } from '@authup/server-kit';
import { buildErrorMessageForAttribute } from 'validup';
import type { IRoleAttributeRepository, IRoleAttributeService } from './types.ts';
import {
    decodeQuery,
    redactUnreachedRelations,
    widenSparseRootProjection,
} from '../../query/index.ts';
import { roleAttributeSchema } from './schema.ts';
import type { IRoleRepository } from '../role/types.ts';
import { EntityAttributeValidator, buildAttributePolicyData } from '../attribute/index.ts';

export type RoleAttributeServiceContext = {
    repository: IRoleAttributeRepository;
    roleRepository: Pick<IRoleRepository, 'findManyBy' | 'findOneBy'>;
};

export class RoleAttributeService extends AbstractEntityService implements IRoleAttributeService {
    protected repository: IRoleAttributeRepository;

    protected roleRepository: RoleAttributeServiceContext['roleRepository'];

    protected validator: EntityAttributeValidator;

    constructor(ctx: RoleAttributeServiceContext) {
        super();
        this.repository = ctx.repository;
        this.roleRepository = ctx.roleRepository;
        this.validator = new EntityAttributeValidator();
    }

    async getMany(
        query: Record<string, any>,
        actor: ActorContext,
    ): Promise<EntityRepositoryFindManyResult<RoleAttribute>> {
        const permissionNames = [
            PermissionName.ROLE_READ,
            PermissionName.ROLE_UPDATE,
            PermissionName.ROLE_DELETE,
        ];

        await actor.permissionEvaluator.preEvaluateOneOf({ name: permissionNames });

        let parsed = await decodeQuery(query, { schema: roleAttributeSchema, actor });

        // Compile the read permissions into a row condition (#3286 phase 3): the
        // authorization runs as WHERE, so pagination and totals stay exact. A
        // non-expressible policy falls back to the per-row loop below.
        // A grant policy is written against the role, not this row, so
        // naming the realm column keeps it off the attribute table: such a
        // grant is decided per row, its reach still pushes down.
        const compiled = await compileQueryReach(parsed, actor.permissionEvaluator, {
            name: permissionNames,
            realmAttributeName: 'realmId',
        });

        if (compiled.verdict === 'deny') {
            // no row can pass — a constant-false condition keeps the meta shape
            parsed = appendQueryConditions(parsed, inArray('id', []));
        } else if (compiled.verdict === 'conditional') {
            parsed = appendQueryConditions(parsed, compiled.condition);
        } else if (compiled.verdict === 'post') {
            // the rows are evaluated one by one, each on its whole default row
            parsed = widenSparseRootProjection(parsed, roleAttributeSchema, ['realmId']);
        }

        const {
            data: entities,
            meta,
        } = await this.repository.findMany(parsed);

        if (compiled.verdict !== 'post') {
            return { data: await redactUnreachedRelations(entities, parsed, roleAttributeSchema, actor), meta };
        }

        const data: RoleAttribute[] = [];

        const roles = entities.length > 0 ?
            await this.roleRepository.findManyBy(inArray('id', [...new Set(entities.map((entity) => entity.roleId))])) :
            [];
        const rolesById = new Map(roles.map((role) => [role.id, role]));

        for (const entity of entities) {
            const role = rolesById.get(entity.roleId);

            if (!role) {
                continue;
            }

            const reached = await reachesRecordOneOf(actor.permissionEvaluator, {
                name: [
                    PermissionName.ROLE_READ,
                    PermissionName.ROLE_UPDATE,
                    PermissionName.ROLE_DELETE,
                ],
                realm: entity.realmId,
                data: buildAttributePolicyData(role, entity, parsed),
            });

            if (!reached) {
                continue;
            }

            data.push(entity);
        }

        return {
            data: await redactUnreachedRelations(data, parsed, roleAttributeSchema, actor),
            meta,
        };
    }

    async getOne(
        id: string,
        actor: ActorContext,
    ): Promise<RoleAttribute> {
        await actor.permissionEvaluator.preEvaluateOneOf({
            name: [
                PermissionName.ROLE_READ,
                PermissionName.ROLE_UPDATE,
                PermissionName.ROLE_DELETE,
            ],
        });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecordOneOf(actor.permissionEvaluator, {
            name: [
                PermissionName.ROLE_READ,
                PermissionName.ROLE_UPDATE,
                PermissionName.ROLE_DELETE,
            ],
            realm: entity.realmId,
            data: buildAttributePolicyData(await this.readRole(entity.roleId), entity),
        });

        return entity;
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<RoleAttribute> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_UPDATE });

        // A body may name the owner through the `role` relation, but only its
        // ID is taken: with no join column to resolve it from,
        // `validateRelations` keeps such an object VERBATIM, and its
        // `realmId` would then gate ROLE_UPDATE against a realm of the
        // caller's choosing. Reduced to the id, the realm comes from the row
        // the join-column validation loads. A `roleId` alongside it wins.
        if (typeof data.role !== 'undefined') {
            const relationId = isObject(data.role) ? data.role.id : undefined;

            data.roleId = data.roleId || relationId;
        }

        delete data.role;
        delete data.realmId;

        if (typeof data.roleId !== 'string') {
            throw new ValidationError(buildErrorMessageForAttribute('roleId'));
        }

        Object.assign(data, await this.validator.run(data, { group: ValidatorGroup.CREATE }));

        await this.repository.validateRelations(data);

        if (!isObject(data.role)) {
            throw new EntityNotFoundError();
        }

        data.realmId = data.role.realmId;

        const entity = this.repository.create({
            name: data.name,
            value: data.value,
            roleId: data.roleId,
            realmId: data.realmId,
        });

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.ROLE_UPDATE,
            realm: entity.realmId,
            data: buildAttributePolicyData(await this.readRole(entity.roleId), entity),
        });

        await this.repository.save(entity);

        return entity;
    }

    async update(
        id: string,
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<RoleAttribute> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_UPDATE });

        let entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        // an echoed name is no rename, and a stored one may predate the key rule
        if (data.name === entity.name) {
            delete data.name;
        }

        Object.assign(data, await this.validator.run(data, { group: ValidatorGroup.UPDATE }));

        await this.repository.validateRelations(data);

        // Only the name and value are writable: the id, the owner and the
        // role-derived realmId are IMMUTABLE on update. A new owner would be
        // authorized against its realm instead of the stored one, a body
        // realmId would pick the realm ROLE_UPDATE is gated against, and a
        // body id would retarget the save onto another row. To move an
        // attribute, delete + recreate.
        const role = await this.readRole(entity.roleId);
        const realm = entity.realmId ?? null;
        const current = { realm, data: buildAttributePolicyData(role, entity) };

        const patch: Partial<RoleAttribute> = {};

        if (typeof data.name !== 'undefined') {
            patch.name = data.name;
        }

        if (typeof data.value !== 'undefined') {
            patch.value = data.value;
        }

        entity = this.repository.merge(entity, patch);

        await evaluateRecordUpdate(actor.permissionEvaluator, {
            name: PermissionName.ROLE_UPDATE,
            current,
            next: { realm, data: buildAttributePolicyData(role, entity) },
        });

        await this.repository.save(entity);

        return entity;
    }

    async delete(
        id: string,
        actor: ActorContext,
    ): Promise<RoleAttribute> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.ROLE_UPDATE });

        const entity = await this.repository.findOneBy({ id });

        if (!entity) {
            throw new EntityNotFoundError();
        }

        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.ROLE_UPDATE,
            realm: entity.realmId,
            data: buildAttributePolicyData(await this.readRole(entity.roleId), entity),
        });

        const { id: entityId } = entity;

        await this.repository.remove(entity);
        entity.id = entityId;

        return entity;
    }

    /**
     * The role a ROLE_* grant is judged on.
     */
    private async readRole(id: string): Promise<Role> {
        const role = await this.roleRepository.findOneBy({ id });

        if (!role) {
            throw new EntityNotFoundError();
        }

        return role;
    }
}
