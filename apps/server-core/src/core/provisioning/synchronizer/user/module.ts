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
import { buildUserFakeEmail } from '@authup/core-kit';
import { isBCryptHash, pickRecord } from '@authup/kit';
import { UserCredentialsService } from '../../../authentication/credential/index.ts';
import type {
    IClientRepository,
    IUserRepository,
} from '../../../entities/index.ts';
import type { IPathRepository } from '../../../entities/path/types.ts';
import type { UserProvisioningEntity } from '../../entities/user/index.ts';
import { ProvisioningEntityStrategyType, normalizeEntityProvisioningStrategy } from '../../strategy/index.ts';
import type { ProvisioningSynchronizeContext } from '../../types.ts';
import { BaseProvisioningSynchronizer } from '../base.ts';
import { ProvisioningEntityResolver } from '../entity-resolver.ts';
import { ProvisioningJunctionSynchronizer } from '../junction-synchronizer.ts';
import { resolveRelationPath } from '../path/relation.ts';
import type { UserProvisioningSynchronizerContext } from './types.ts';

export class UserProvisioningSynchronizer extends BaseProvisioningSynchronizer<UserProvisioningEntity> {
    protected userRepository: IUserRepository;

    protected clientRepository: IClientRepository;

    protected pathRepository?: IPathRepository;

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

        let attributes = await this.userRepository.findOneBy({
            name: input.attributes.name,
            realmId: input.attributes.realmId || null,
        });

        if (strategy.type === ProvisioningEntityStrategyType.ABSENT) {
            if (attributes) {
                await this.userRepository.remove(attributes);
            }

            return {
                ...input,
                attributes: attributes || input.attributes,
            };
        }

        let created = false;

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
                    if (!strategy.attributes || strategy.attributes.includes('password')) {
                        await this.protectPassword(input.attributes, attributes.id);
                    }

                    if (
                        strategy.attributes &&
                        strategy.attributes.includes('email')
                    ) {
                        input.attributes.email = input.attributes.email ||
                            attributes.email ||
                            buildUserFakeEmail(input.attributes.name || attributes.name);
                    }

                    // Declaring the folder IS the ask, so a selective merge
                    // carries it whether or not its list names `pathId`
                    // (#3632).
                    const keys = pathId && strategy.attributes ?
                        [...strategy.attributes, 'pathId' as const] :
                        strategy.attributes;

                    attributes = this.userRepository.merge(
                        attributes,
                        keys ?
                            pickRecord(input.attributes, keys) :
                            input.attributes,
                    );

                    attributes = await this.userRepository.save(attributes);

                    break;
                }
                case ProvisioningEntityStrategyType.REPLACE:
                    await this.protectPassword(input.attributes, attributes.id);

                    input.attributes.email = input.attributes.email ||
                        attributes.email ||
                        (input.attributes.name ? buildUserFakeEmail(input.attributes.name) : undefined);

                    input.attributes.id = attributes.id;
                    attributes = await this.userRepository.save(this.userRepository.create(input.attributes));

                    break;
            }
        } else {
            created = true;

            await this.protectPassword(input.attributes);

            if (!input.attributes.email && input.attributes.name) {
                input.attributes.email = buildUserFakeEmail(input.attributes.name);
            }

            attributes = await this.userRepository.save(this.userRepository.create(input.attributes));
        }

        // createOnly leaves a row it did not create alone, and that includes
        // its roles and permissions.
        if (created || strategy.type !== ProvisioningEntityStrategyType.CREATE_ONLY) {
            const user = attributes;

            await this.bind(() => this.synchronizeRelations(user, input), context);
        }

        return {
            ...input,
            attributes,
        };
    }

    /**
     * Hash a declared plaintext password. One the stored hash of the user
     * `id` already stands for is dropped, which leaves the column unwritten.
     */
    protected async protectPassword(attributes: Partial<User>, id?: string): Promise<void> {
        const { password } = attributes;

        if (!password) {
            return;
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

                return;
            }
        }

        if (!hashed) {
            attributes.password = await this.credentialsService.protect(password);
        }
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
