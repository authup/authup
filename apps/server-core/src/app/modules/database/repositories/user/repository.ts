/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Realm, Role, User } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import type { IQuery } from '@rapiq/core';
import type { EntityRepositoryLockMode, EntityRepositoryLookupOptions } from 'repoly';
import type { Grant } from '@authup/access';
import type { EntityManager, Repository } from 'typeorm';
import type { IUserRepository, SessionOwner, SessionRevocation } from '../../../../../core/index.ts';
import {
    RealmEntity,
    UserEntity,
    UserPermissionEntity,
    UserRoleEntity,
} from '../../../../../adapters/database/domains/index.ts';
import { translateWhereConditions } from '../helpers.ts';
import { loadBoundPermissions, loadBoundRoles } from '../bindings.ts';
import type { IQueryCache } from '../../cache/index.ts';
import { USER_ATTRIBUTE_STORE } from '../attribute/store.ts';
import { EntityRepositoryAdapter } from '../entity/index.ts';
import { RealmRepositoryAdapter } from '../realm/repository.ts';
import { recordSessionRevocation } from '../session-revocation/index.ts';

export type UserRepositoryAdapterContext = {
    repository: Repository<User>,
    realmRepository: Repository<Realm>,
};

export class UserRepositoryAdapter extends EntityRepositoryAdapter<User> implements IUserRepository {
    protected cache: IQueryCache;

    constructor(
        ctx: UserRepositoryAdapterContext,
        cache: IQueryCache,
    ) {
        super(ctx.repository, {
            alias: 'user',
            target: UserEntity,
            entity: 'user',
            realmRepository: new RealmRepositoryAdapter(ctx.realmRepository, cache),
            attributes: USER_ATTRIBUTE_STORE,
        });

        this.cache = cache;
    }

    async findOne(id: string, query?: IQuery, options?: EntityRepositoryLookupOptions): Promise<User | null> {
        return this.findOneWithQuery(id, query, options);
    }

    // Also re-selects the password-recovery columns: they are select:false, so a
    // plain findOneBy never loads them, and a save cannot clear a column it did
    // not load.
    async findOneByWithEmail(where: Record<string, any>): Promise<User | null> {
        const qb = this.repository.createQueryBuilder('user');

        qb.addSelect('user.email');
        qb.addSelect(['user.resetHash', 'user.resetExpires']);

        const translated = translateWhereConditions(where);

        qb.where(translated);

        // An address is not unique in a realm: the account that proved it
        // comes first, then the one that has held it longest.
        qb.orderBy('user.active', 'DESC')
            .addOrderBy('user.emailVerified', 'DESC')
            .addOrderBy('user.createdAt', 'ASC')
            .addOrderBy('user.id', 'ASC')
            .limit(1);

        return qb.getOne();
    }

    async findOneWithPassword(where: Record<string, any>): Promise<User | null> {
        return this.repository.createQueryBuilder('user')
            .addSelect('user.password')
            .where(translateWhereConditions(where))
            .getOne();
    }

    async getBoundRoles(entity: string | User): Promise<Role[]> {
        const id = typeof entity === 'string' ? entity : entity.id;

        return loadBoundRoles({
            manager: this.repository.manager,
            cache: this.cache,
            junctionTarget: UserRoleEntity,
            schema: EntityType.USER_ROLE,
            ownerColumn: 'userId',
            ownerId: id,
        });
    }

    async getBoundPermissions(entity: string | User): Promise<Grant[]> {
        const id = typeof entity === 'string' ? entity : entity.id;

        return loadBoundPermissions({
            manager: this.repository.manager,
            cache: this.cache,
            junctionTarget: UserPermissionEntity,
            schema: EntityType.USER_PERMISSION,
            ownerColumn: 'userId',
            ownerId: id,
        });
    }

    async recordSessionRevocation(owner: SessionOwner, keptSessionId?: string): Promise<SessionRevocation> {
        return recordSessionRevocation(this.repository.manager, owner, keptSessionId);
    }

    override withManager(
        manager: EntityManager,
        lock: EntityRepositoryLockMode = this.options.lock ?? 'none',
    ): this {
        const instance = new UserRepositoryAdapter({
            repository: manager.getRepository(UserEntity),
            realmRepository: manager.getRepository(RealmEntity),
        }, this.cache) as this;

        instance.options = { ...this.options, lock };

        return instance;
    }
}
