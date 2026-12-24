/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Permission, PermissionPolicy, Policy } from '@authup/core-kit';
import type { IPermissionPolicyRepository } from '../../../entities/permission-policy/types.ts';
import type { IPermissionRepository, IPolicyRepository } from '../../../entities/index.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { PermissionProvisioningEntity } from '../../entities/permission/index.ts';
import {
    ProvisioningEntityStrategyAction,
    ProvisioningEntityStrategyType,
    normalizeEntityProvisioningStrategy,
} from '../../strategy/index.ts';
import type { IProvisioningRealmRepairer } from '../../types.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import { findOwnedEntity } from '../owner.ts';
import { carryRelationPath, resolveRelationPath } from '../path/relation.ts';
import type { PermissionProvisioningSynchronizerContext } from './types.ts';

export class PermissionProvisioningSynchronizer extends BaseProvisioningSynchronizer<PermissionProvisioningEntity> {
    protected repository : IPermissionRepository;

    protected realmRepairer?: IProvisioningRealmRepairer;

    protected pathRepository?: IPathRepository;

    protected policyRepository?: IPolicyRepository;

    protected permissionPolicyRepository?: IPermissionPolicyRepository;

    constructor(ctx: PermissionProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.realmRepairer = ctx.realmRepairer;
        this.pathRepository = ctx.pathRepository;
        this.policyRepository = ctx.policyRepository;
        this.permissionPolicyRepository = ctx.permissionPolicyRepository;
    }

    async synchronize(input: PermissionProvisioningEntity): Promise<PermissionProvisioningEntity> {
        this.canonicalizeName(input.attributes);

        const strategy = normalizeEntityProvisioningStrategy(input.strategy);

        const lookup = await findOwnedEntity(this.repository, input.attributes);
        let existing = lookup.entity;

        if (
            existing &&
            lookup.realmless &&
            strategy.type !== ProvisioningEntityStrategyType.ABSENT
        ) {
            existing = await this.repairRealm(existing, input.attributes.realmId as string);
        }

        const plan = this.planStrategy(strategy, existing);

        if (plan.action === ProvisioningEntityStrategyAction.REMOVE) {
            return {
                ...input,
                attributes: await this.applyRemoval(this.repository, plan) || input.attributes,
            };
        }

        // A folder is created only for a row this pass writes: createOnly
        // leaves an existing one alone.
        const pathId = plan.action !== ProvisioningEntityStrategyAction.KEEP ?
            await resolveRelationPath(this.pathRepository, input.relations, input.attributes.realmId || null) :
            undefined;

        if (pathId) {
            input.attributes.pathId = pathId;
        }

        const attributes = await this.applyWrite(this.repository, carryRelationPath(plan, pathId), input.attributes);

        if (input.relations?.policies && input.relations.policies.length > 0) {
            await this.synchronizePolicies(attributes, input.relations.policies);
        }

        return {
            ...input,
            attributes,
        };
    }

    /**
     * The rows referring to the permission take the realm first, so an
     * interrupted repair is found again on the next boot.
     */
    protected async repairRealm(entity: Permission, realmId: string): Promise<Permission> {
        if (this.realmRepairer) {
            await this.realmRepairer.repairPermission(entity.id, realmId);
        }

        entity.realmId = realmId;

        return this.repository.save(entity);
    }

    /**
     * A policy name resolves in the permission's own scope first: its client,
     * then its realm, then the global set. Another owner's row never matches.
     */
    async resolvePolicy(permission: Permission, name: string): Promise<Policy | null> {
        if (!this.policyRepository) {
            return null;
        }

        const candidates: { clientId: string | null, realmId: string | null }[] = [];

        if (permission.clientId) {
            candidates.push({ clientId: permission.clientId, realmId: permission.realmId ?? null });
        }

        if (permission.realmId) {
            candidates.push({ clientId: null, realmId: permission.realmId });
        }

        candidates.push({ clientId: null, realmId: null });

        for (const candidate of candidates) {
            const policy = await this.policyRepository.findOneBy({ name, ...candidate });

            if (policy) {
                return policy;
            }
        }

        return null;
    }

    private async synchronizePolicies(permission: Permission, policyNames: string[]): Promise<void> {
        if (!this.policyRepository || !this.permissionPolicyRepository) {
            throw new Error(
                'Provisioning: policy/permissionPolicy repositories must be wired to attach policies to permissions.',
            );
        }

        // two names may resolve to one policy
        const entries = new Map<string, PermissionPolicy>();

        for (const policyName of policyNames) {
            const policy = await this.resolvePolicy(permission, policyName.trim().toLowerCase());

            if (!policy) {
                throw new Error(
                    `Provisioning: policy '${policyName}' not found for permission '${permission.name}'.`,
                );
            }

            const existing = await this.permissionPolicyRepository.findOneBy({
                permissionId: permission.id,
                policyId: policy.id,
            });

            if (existing) {
                continue;
            }

            entries.set(policy.id, this.permissionPolicyRepository.create({
                permissionId: permission.id,
                permissionRealmId: permission.realmId,
                policyId: policy.id,
                policyRealmId: policy.realmId,
            }));
        }

        await this.permissionPolicyRepository.saveMany(entries.values().toArray());
    }
}
