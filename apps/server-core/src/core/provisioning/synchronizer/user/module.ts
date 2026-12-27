/*
 * Copyright (c) 2026-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type {
    Permission,
    Role,
    User,
    UserPermission,
    UserRole,
} from '@authup/core-kit';
import { IdentityType, buildUserFakeEmail } from '@authup/core-kit';
import { isBCryptHash } from '@authup/kit';
import { UserCredentialsService } from '../../../authentication/credential/index.ts';
import type { ISessionManager } from '../../../authentication/session/types.ts';
import type {
    IClientRepository,
    IUserRepository,
} from '../../../entities/index.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { UserProvisioningEntity } from '../../entities/user/index.ts';
import { ProvisioningEntityStrategyAction, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import type { ProvisioningSynchronizeContext } from '../../types.ts';
import type { ProvisioningWritePlan } from '../types.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import { ProvisioningEntityResolver } from '../entity-resolver.ts';
import { ProvisioningJunctionSynchronizer } from '../junction-synchronizer.ts';
import { carryRelationPath, resolveRelationPath } from '../path/relation.ts';
import type { UserProvisioningSynchronizerContext } from './types.ts';

export class UserProvisioningSynchronizer extends BaseProvisioningSynchronizer<UserProvisioningEntity> {
    protected userRepository: IUserRepository;

    protected clientRepository: IClientRepository;

    protected pathRepository?: IPathRepository;

    protected sessionManager?: ISessionManager;

    protected permissionResolver: ProvisioningEntityResolver<Permission>;

    protected roleResolver: ProvisioningEntityResolver<Role>;

    protected permissionJunction: ProvisioningJunctionSynchronizer<UserPermission>;

    protected roleJunction: ProvisioningJunctionSynchronizer<UserRole>;

    protected credentialsService: UserCredentialsService;

    constructor(ctx: UserProvisioningSynchronizerContext) {
        super();

        this.userRepository = ctx.userRepository;
        this.clientRepository = ctx.clientRepository;
        this.pathRepository = ctx.pathRepository;
        this.sessionManager = ctx.sessionManager;

        this.permissionResolver = new ProvisioningEntityResolver(ctx.permissionRepository);
        this.roleResolver = new ProvisioningEntityResolver(ctx.roleRepository);

        this.permissionJunction = new ProvisioningJunctionSynchronizer({
            repository: ctx.userPermissionRepository,
            ownerKey: 'userId',
            ownerRealmKey: 'userRealmId',
        });
        this.roleJunction = new ProvisioningJunctionSynchronizer({
            repository: ctx.userRoleRepository,
            ownerKey: 'userId',
            ownerRealmKey: 'userRealmId',
        });

        this.credentialsService = new UserCredentialsService();
    }

    async synchronize(
        input: UserProvisioningEntity,
        context?: ProvisioningSynchronizeContext,
    ): Promise<UserProvisioningEntity> {
        this.canonicalizeName(input.attributes);

        const strategy = normalizeEntityProvisioningStrategy(input.strategy);

        const plan = this.planStrategy(strategy, await this.userRepository.findOneBy({
            name: input.attributes.name,
            realmId: input.attributes.realmId || null,
        }));

        if (plan.action === ProvisioningEntityStrategyAction.REMOVE) {
            return {
                ...input,
                attributes: await this.applyRemoval(this.userRepository, plan) || input.attributes,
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

        let passwordRewritten = false;

        switch (plan.action) {
            case ProvisioningEntityStrategyAction.CREATE:
                await this.protectPassword(input.attributes);

                if (!input.attributes.email && input.attributes.name) {
                    input.attributes.email = buildUserFakeEmail(input.attributes.name);
                }

                break;
            case ProvisioningEntityStrategyAction.MERGE:
                if (!plan.keys || plan.keys.includes('password')) {
                    passwordRewritten = await this.protectPassword(input.attributes, plan.existing.id);
                }

                if (plan.keys && plan.keys.includes('email')) {
                    input.attributes.email = input.attributes.email ||
                        plan.existing.email ||
                        buildUserFakeEmail(input.attributes.name || plan.existing.name);
                }

                break;
            case ProvisioningEntityStrategyAction.REPLACE:
                passwordRewritten = await this.protectPassword(input.attributes, plan.existing.id);

                input.attributes.email = input.attributes.email ||
                    plan.existing.email ||
                    (input.attributes.name ? buildUserFakeEmail(input.attributes.name) : undefined);

                break;
        }

        const attributes = passwordRewritten ?
            await this.applyPasswordWrite(
                carryRelationPath(this.endPendingReset(plan, input.attributes), pathId),
                input.attributes,
            ) :
            await this.applyWrite(this.userRepository, carryRelationPath(plan, pathId), input.attributes);

        // createOnly leaves a row it did not create alone, and that includes
        // its roles and permissions.
        if (plan.action !== ProvisioningEntityStrategyAction.KEEP) {
            const user = attributes;

            await this.bind(() => this.synchronizeRelations(user, input), context);
        }

        return {
            ...input,
            attributes,
        };
    }

    /**
     * A reset code mailed before the password was rewritten would undo it, so
     * the write clears it, also under a merge that lists its keys.
     */
    protected endPendingReset(
        plan: ProvisioningWritePlan<User>,
        attributes: Partial<User>,
    ): ProvisioningWritePlan<User> {
        attributes.resetHash = null;
        attributes.resetExpires = null;

        if (plan.action !== ProvisioningEntityStrategyAction.MERGE || !plan.keys) {
            return plan;
        }

        return { ...plan, keys: [...plan.keys, 'resetHash', 'resetExpires'] };
    }

    /**
     * Write a user whose password this pass replaces, and end the sessions
     * that were opened with the previous one.
     */
    protected async applyPasswordWrite(
        plan: ProvisioningWritePlan<User>,
        attributes: Partial<User>,
    ): Promise<User> {
        const { entity, revocation } = await this.userRepository.transaction(async (repository) => {
            const entity = await this.applyWrite(repository, plan, attributes);

            return {
                entity,
                revocation: this.sessionManager ?
                    await repository.recordSessionRevocation({ sub: entity.id, subKind: IdentityType.USER }) :
                    undefined,
            };
        });

        if (revocation) {
            await this.sessionManager?.completeRevocation(revocation);
        }

        return entity;
    }

    /**
     * Hash a declared plaintext password. One the stored hash of the user
     * `id` already stands for is dropped, which leaves the column unwritten.
     * Answers whether a password is left to write.
     */
    protected async protectPassword(attributes: Partial<User>, id?: string): Promise<boolean> {
        const { password } = attributes;

        if (!password) {
            return false;
        }

        const hashed = isBCryptHash(password);
        // read on its own: the column is `select: false`
        const stored = id ? await this.userRepository.findOneWithPassword({ id }) : null;

        if (stored?.password) {
            const unchanged = hashed ?
                stored.password === password :
                await this.credentialsService.verify(password, stored);

            if (unchanged) {
                delete attributes.password;

                return false;
            }
        }

        if (!hashed) {
            attributes.password = await this.credentialsService.protect(password);
        }

        return true;
    }

    protected async synchronizeRelations(attributes: User, input: UserProvisioningEntity): Promise<void> {
        // Permissions (Global, Realm & Client)
        const permissions : Permission[] = [
            ...await this.permissionResolver.resolveGlobal(
                input.relations && input.relations.globalPermissions,
            ),
            ...(attributes.realmId ?
                [
                    ...await this.permissionResolver.resolveRealm(
                        input.relations && input.relations.realmPermissions,
                        attributes.realmId,
                    ),
                    ...await this.permissionResolver.resolveClientOwned(
                        input.relations && input.relations.clientPermissions,
                        attributes.realmId,
                        this.clientRepository,
                    ),
                ] :
                []),
        ];

        if (permissions.length > 0) {
            await this.permissionJunction.synchronize(
                attributes,
                permissions,
                'permissionId',
                'permissionRealmId',
            );
        }

        // Roles (Global, Realm & Client)
        const roles : Role[] = [
            ...await this.roleResolver.resolveGlobal(
                input.relations && input.relations.globalRoles,
            ),
            ...(attributes.realmId ?
                [
                    ...await this.roleResolver.resolveRealm(
                        input.relations && input.relations.realmRoles,
                        attributes.realmId,
                    ),
                    ...await this.roleResolver.resolveClientOwned(
                        input.relations && input.relations.clientRoles,
                        attributes.realmId,
                        this.clientRepository,
                    ),
                ] :
                []),
        ];

        if (roles.length > 0) {
            await this.roleJunction.synchronize(
                attributes,
                roles,
                'roleId',
                'roleRealmId',
            );
        }
    }
}
