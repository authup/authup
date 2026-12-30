/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    BuiltInPolicyType,
    evaluateRecord,
} from '@authup/access';
import { EntityConflictError, ValidationError } from '@authup/errors';
import { ValidatorGroup } from '@authup/kit';
import { PermissionName, PermissionPolicyValidator } from '@authup/core-kit';
import type { Permission, PermissionPolicy } from '@authup/core-kit';
import type { ActorContext } from '@authup/server-kit';
import type { IEntityRepository } from 'repoly';
import { assertPolicyReachableByOwner } from '../policy/ownership.ts';
import { JunctionService } from '../junction-owner/index.ts';
import type { IPermissionPolicyRepository, IPermissionPolicyService } from './types.ts';
import { permissionPolicySchema } from './schema.ts';
import { isRealmReachable } from '../realm/helpers.ts';

export type PermissionPolicyServiceContext = {
    repository: IPermissionPolicyRepository;
    permissionRepository: IEntityRepository<Permission>;
};

export class PermissionPolicyService extends JunctionService<PermissionPolicy, IPermissionPolicyRepository> implements IPermissionPolicyService {
    protected validator: PermissionPolicyValidator;

    constructor(ctx: PermissionPolicyServiceContext) {
        super({
            repository: ctx.repository,
            schema: permissionPolicySchema,
            ownerRealmKey: 'permissionRealmId',
            readPermissionNames: [
                PermissionName.PERMISSION_READ,
                PermissionName.PERMISSION_UPDATE,
            ],
            deletePermissionName: PermissionName.PERMISSION_UPDATE,
            definition: {
                key: 'permissionId',
                relation: 'permission',
                repository: ctx.permissionRepository,
            },
        });
        this.validator = new PermissionPolicyValidator();
    }

    async create(
        data: Record<string, any>,
        actor: ActorContext,
    ): Promise<PermissionPolicy> {
        await actor.permissionEvaluator.preEvaluate({ name: PermissionName.PERMISSION_UPDATE });

        const validated = await this.validator.run(data, { group: ValidatorGroup.CREATE });

        await this.repository.validateRelations(validated);

        const existing = await this.repository.findOneBy({
            permissionId: validated.permissionId,
            policyId: validated.policyId,
        });

        if (existing) {
            throw new EntityConflictError({ entity: 'permission-policy' });
        }

        if (validated.permission) {
            validated.permissionRealmId = validated.permission.realmId;
        }

        if (validated.policy) {
            validated.policyRealmId = validated.policy.realmId;

            if (!isRealmReachable(validated.policy.realmId, validated.permissionRealmId)) {
                throw new ValidationError('It is not possible to bind a policy of another realm to a permission.');
            }

            assertPolicyReachableByOwner(validated.policy, validated.permission?.clientId ?? null);
        }

        // Stamp the owner (permission) realm so the realmScope factor gates cross-realm writes.
        await evaluateRecord(actor.permissionEvaluator, {
            name: PermissionName.PERMISSION_UPDATE,
            realm: this.junctionResourceRealm(validated),
            client: this.junctionOwner(validated),
            data: { [BuiltInPolicyType.ATTRIBUTES]: this.junctionAttributes(validated) },
        });

        let entity = this.repository.create(validated);

        entity = await this.repository.save(entity);

        return entity;
    }
}
