/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { RealmScope } from '@authup/access';
import { ValidationError } from '@authup/errors';
import { pickRecord } from '@authup/kit';
import type { Permission, Role, RolePermission } from '@authup/core-kit';
import type {
    IClientRepository,
    IPolicyRepository,
    IRolePermissionRepository,
    IRoleRepository,
} from '../../../entities/index.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { RoleProvisioningEntity, RoleProvisioningRelations } from '../../entities/role/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import type { IProvisioningRealmRepairer, ProvisioningSynchronizeContext } from '../../types.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import { findOwnedEntity } from '../owner.ts';
import { ProvisioningEntityResolver } from '../entity-resolver.ts';
import { ProvisioningJunctionSynchronizer } from '../junction-synchronizer.ts';
import { resolveRelationPath } from '../path/relation.ts';
import type { RoleProvisioningSynchronizerContext } from './types.ts';

export class RoleProvisioningSynchronizer extends BaseProvisioningSynchronizer<RoleProvisioningEntity> {
    protected repository : IRoleRepository;

    protected realmRepairer?: IProvisioningRealmRepairer;

    protected pathRepository?: IPathRepository;

    protected clientRepository: IClientRepository;

    protected policyRepository: IPolicyRepository;

    protected permissionResolver : ProvisioningEntityResolver<Permission>;

    protected rolePermissionRepository: IRolePermissionRepository;

    protected permissionJunction: ProvisioningJunctionSynchronizer<RolePermission>;

    protected globalPermissions: Set<string>;

    constructor(ctx: RoleProvisioningSynchronizerContext) {
        super();

        this.repository = ctx.repository;
        this.realmRepairer = ctx.realmRepairer;
        this.pathRepository = ctx.pathRepository;
        this.clientRepository = ctx.clientRepository;
        this.policyRepository = ctx.policyRepository;
        this.permissionResolver = new ProvisioningEntityResolver(ctx.permissionRepository);
        this.rolePermissionRepository = ctx.rolePermissionRepository;
        this.globalPermissions = new Set(
            (ctx.globalPermissions ?? []).map((name) => name.trim().toLowerCase()),
        );
        this.permissionJunction = new ProvisioningJunctionSynchronizer({
            repository: ctx.rolePermissionRepository,
            ownerKey: 'roleId',
            ownerRealmKey: 'roleRealmId',
        });
    }

    async synchronize(
        input: RoleProvisioningEntity,
        context?: ProvisioningSynchronizeContext,
    ): Promise<RoleProvisioningEntity> {
        this.canonicalizeName(input.attributes);

        const strategy = normalizeEntityProvisioningStrategy(input.strategy);
        const lookup = await findOwnedEntity(this.repository, input.attributes);
        let attributes = lookup.entity;

        if (
            attributes &&
            lookup.realmless &&
            strategy.type !== ProvisioningEntityStrategyType.ABSENT
        ) {
            attributes = await this.repairRealm(attributes, input.attributes.realmId as string);
        }

        if (strategy.type === ProvisioningEntityStrategyType.ABSENT) {
            if (attributes) {
                await this.repository.remove(attributes);
            }

            return {
                ...input,
                attributes: attributes || input.attributes,
            };
        }

        // createOnly leaves a row it did not create alone, its permission
        // bindings included, unless the row is built in: only provisioning
        // writes one, so its bindings are the file's to extend.
        const bindRelations = !attributes ||
            !!attributes.builtIn ||
            strategy.type !== ProvisioningEntityStrategyType.CREATE_ONLY;

        // resolved before any write: a role saved ahead of a failed lookup
        // would be skipped by the next createOnly pass, its bindings lost
        const policyId = bindRelations && input.relations ?
            await this.resolvePolicyId(input.relations) :
            undefined;

        // A folder is created only for a row this pass writes: createOnly
        // leaves an existing one alone.
        const pathId = !attributes || strategy.type !== ProvisioningEntityStrategyType.CREATE_ONLY ?
            await resolveRelationPath(this.pathRepository, input.relations, input.attributes.realmId || null) :
            undefined;

        if (pathId) {
            input.attributes.pathId = pathId;
        }

        if (attributes) {
            switch (strategy.type) {
                case ProvisioningEntityStrategyType.MERGE: {
                    // Declaring the folder IS the ask, so a selective merge
                    // carries it whether or not its list names `pathId`
                    // (#3632).
                    const keys = pathId && strategy.attributes ?
                        [...strategy.attributes, 'pathId' as const] :
                        strategy.attributes;

                    attributes = this.repository.merge(
                        attributes,
                        keys ?
                            pickRecord(input.attributes, keys) :
                            input.attributes,
                    );

                    attributes = await this.repository.save(attributes);

                    break;
                }
                case ProvisioningEntityStrategyType.REPLACE:
                    input.attributes.id = attributes.id;
                    attributes = await this.repository.save(this.repository.create(input.attributes));

                    break;
            }
        } else {
            attributes = await this.repository.save(this.repository.create(input.attributes));
        }

        if (bindRelations && input.relations) {
            const role = attributes;
            const { relations } = input;

            await this.bind(() => this.synchronizeRelations(role, input, relations, policyId), context);
        }

        return {
            ...input,
            attributes,
        };
    }

    protected async resolvePolicyId(relations: RoleProvisioningRelations): Promise<string | undefined> {
        if (!relations.globalPermissionsPolicy) {
            return undefined;
        }

        const policy = await this.policyRepository.findOneBy({
            name: relations.globalPermissionsPolicy,
            realmId: null,
            clientId: null,
        });

        if (!policy) {
            throw new ValidationError(`The global policy ${relations.globalPermissionsPolicy} does not exist.`);
        }

        return policy.id;
    }

    protected async synchronizeRelations(
        attributes: Role,
        input: RoleProvisioningEntity,
        relations: RoleProvisioningRelations,
        policyId?: string,
    ): Promise<void> {
        let globalPermissions = await this.permissionResolver.resolveGlobal(relations.globalPermissions);

        if (relations.globalPermissionsDeclaredOnly) {
            const named = new Set(
                (relations.globalPermissions ?? []).map((name) => name.trim().toLowerCase()),
            );

            globalPermissions = globalPermissions.filter((p) => named.has(p.name) ||
                this.globalPermissions.has(p.name));
        }

        if (relations.globalPermissionsExcluded && relations.globalPermissionsExcluded.length > 0) {
            // names only: `*` is no exclusion, and resolving it here would
            // take every binding of the role away
            const excludeSet = new Set(
                relations.globalPermissionsExcluded
                    .map((name) => name.trim().toLowerCase())
                    .filter((name) => name !== '*'),
            );

            globalPermissions = globalPermissions.filter((p) => !excludeSet.has(p.name));

            // an exclusion declared after the binding was written takes it away
            for (const permission of await this.permissionResolver.resolveGlobal([...excludeSet])) {
                const existing = await this.rolePermissionRepository.findOneBy({
                    roleId: attributes.id,
                    permissionId: permission.id,
                });

                if (existing) {
                    await this.rolePermissionRepository.remove(existing);
                }
            }
        }

        const realmPermissions = attributes.realmId ?
            await this.permissionResolver.resolveRealm(relations.realmPermissions, attributes.realmId) :
            [];

        const defaultScope = relations.globalPermissionsRealmScope;
        const overrides = this.buildRealmScopeOverrides(input);

        // A reach declared for a permission by name is reasserted on a binding
        // that exists, whether or not this pass would bind the permission; the
        // role's default reach is not.
        for (const permission of await this.permissionResolver.resolveGlobal(overrides.keys().toArray())) {
            const existing = await this.rolePermissionRepository.findOneBy({
                roleId: attributes.id,
                permissionId: permission.id,
            });
            const override = overrides.get(permission.name);

            if (existing && override && existing.realmScope !== override) {
                existing.realmScope = override;

                await this.rolePermissionRepository.save(existing);
            }
        }

        const bind = async (permissions: Permission[], bindPolicy: boolean) => {
            for (const permission of permissions) {
                const extra: Record<string, unknown> = {};
                const realmScope = overrides.get(permission.name) ?? defaultScope;

                if (realmScope) {
                    extra.realmScope = realmScope;
                }

                if (bindPolicy && policyId) {
                    extra.policyId = policyId;
                }

                await this.permissionJunction.synchronize(
                    attributes,
                    [permission],
                    'permissionId',
                    'permissionRealmId',
                    extra,
                );
            }
        };

        await bind(globalPermissions, true);
        await bind(realmPermissions, false);

        // Permissions owned by any client of the role's realm, bound at the
        // junction's default reach.
        if (!relations.clientPermissions || !attributes.realmId) {
            return;
        }

        const clientPermissions = await this.permissionResolver.resolveClientOwned(
            relations.clientPermissions,
            attributes.realmId,
            this.clientRepository,
        );

        if (clientPermissions.length > 0) {
            await this.permissionJunction.synchronize(
                attributes,
                clientPermissions,
                'permissionId',
                'permissionRealmId',
            );
        }
    }

    /**
     * The rows referring to the role take the realm first, so an
     * interrupted repair is found again on the next boot.
     */
    protected async repairRealm(entity: Role, realmId: string): Promise<Role> {
        if (this.realmRepairer) {
            await this.realmRepairer.repairRole(entity.id, realmId);
        }

        entity.realmId = realmId;

        return this.repository.save(entity);
    }

    private buildRealmScopeOverrides(input: RoleProvisioningEntity): Map<string, `${RealmScope}`> {
        const overrides = new Map<string, `${RealmScope}`>();
        const declared = input.relations?.globalPermissionsRealmScopeOverrides;

        if (!declared) {
            return overrides;
        }

        for (const realmScope of Object.values(RealmScope)) {
            for (const name of declared[realmScope] ?? []) {
                const normalized = name.trim().toLowerCase();

                // a name only: resolving `*` would rewrite every binding
                if (normalized !== '*') {
                    overrides.set(normalized, realmScope);
                }
            }
        }

        return overrides;
    }
}
