/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client, Realm, Role } from '@authup/core-kit';
import type { ObjectLiteral } from '@authup/kit';
import type { IQuery } from '@rapiq/core';
import type { PermissionPolicyBinding } from '@authup/access';
import type {
    ActorContext,
    EntityRepositoryFindManyResult,
    EntityRepositoryLookupOptions,
    IEntityRepository,
} from '@authup/server-kit';
import type { IRealmProvisioner } from '../../provisioning/types.ts';
import type { IPermissionRepository } from '../permission/types.ts';
import type { IPolicyRepository } from '../policy/types.ts';
import type { IReadScoper } from '../../query/scope.ts';
import type { IRealmRepository, RealmReadOptions } from '../realm/types.ts';

/**
 * One system-provisioned public client (plan 079): `admin-console` or
 * `account-console`. `displayName` is seeded at CREATE only; the
 * MERGE-owned attribute set is derived per definition by
 * `buildSystemClientAttributes`.
 */
export type SystemClientDefinition = {
    name: string;
    displayName: string;
    scopeNames: string[];
};

/**
 * Ensures a realm has its system-provisioned public clients
 * (`admin-console`, `account-console`). Used by startup provisioning
 * (every realm) and the runtime realm-create hook (a single realm).
 * System-level — never gated on an actor.
 */
export interface ISystemClientProvisioner extends IRealmProvisioner {
    ensureForRealm(realm: Realm | { id: string }): Promise<void>;
}

export interface IClientRepository extends IEntityRepository<Client> {
    checkUniqueness(data: Partial<Client>, existing?: Client): Promise<void>;

    findOne(id: string, query?: IQuery, options?: EntityRepositoryLookupOptions): Promise<Client | null>;

    findOneWithSecret(where: Record<string, any>): Promise<Client | null>;

    getBoundRoles(entity: string | Client): Promise<Role[]>;

    getBoundPermissions(entity: string | Client): Promise<PermissionPolicyBinding[]>;

    /**
     * Runs `fn` inside one database transaction. Single-row reads on the
     * handed-in repository (`findOneBy`, `findOneWithSecret`) are taken FOR
     * UPDATE where the driver supports it and `save` commits with the
     * callback, so a read-modify-write across the three calls cannot revert
     * a concurrent write (#3526). Keep the callback to calls on the handed-in repository:
     * the transaction pins one pooled connection, and anything else that
     * reaches the DataSource (the permission evaluator, `validateJoinColumns`,
     * `checkUniqueness`) takes a second one, which exhausts the pool under
     * concurrent saves.
     */
    transaction<R>(fn: (repository: IClientRepository) => Promise<R>): Promise<R>;
}

/**
 * What a secret rotation hands back: the saved record and the plaintext,
 * which exists in this result only (the stored form is hashed in hashed
 * mode and never derived back).
 */
export type ClientSecretRotateResult = {
    entity: Client,
    secret: string,
};

export interface IClientService extends IReadScoper {
    getMany(query: Record<string, any>, actor: ActorContext): Promise<EntityRepositoryFindManyResult<Client>>;
    getOne(
        idOrName: string,
        actor: ActorContext,
        query?: Record<string, any>,
        options?: RealmReadOptions,
    ): Promise<Client>;
    create(data: Record<string, any>, actor: ActorContext): Promise<Client>;
    update(idOrName: string, data: Record<string, any>, actor: ActorContext): Promise<Client>;
    save(
        idOrName: string | undefined,
        data: Record<string, any>,
        actor: ActorContext,
        options?: { updateOnly?: boolean },
    ): Promise<{
        entity: Client,
        created: boolean
    }>;
    delete(id: string, actor: ActorContext): Promise<Client>;
    /**
     * Replace the client's secret (generated when `data.secret` is absent)
     * and, optionally, its storage mode. The ONLY writer of a secret on a
     * client that is not in plain mode.
     */
    rotateSecret(
        idOrName: string,
        data: Record<string, any>,
        actor: ActorContext,
        options?: RealmReadOptions,
    ): Promise<ClientSecretRotateResult>;
    /**
     * Decrypt an encrypted stored secret in place for a reader who passed
     * the gate. A blob that cannot be decrypted (unknown, disabled or
     * foreign key) leaves the record without the field rather than failing
     * the read. Plain and hashed values are untouched.
     */
    revealSecret(entity: Client): Promise<void>;
}

/**
 * The repositories the removal of what a client owns runs through, shared
 * by the client delete and an `absent` provisioning entry.
 */
export type ClientOwnedDefinitionsContext = {
    repository: IClientRepository,
    permissionRepository: IPermissionRepository,
    policyRepository: IPolicyRepository,
};

/**
 * Addresses a client-owned row by name: without a client a name names
 * the clientless row only.
 */
export type ClientOwnedReadOptions = {
    /**
     * The realm (id or name) a name is looked up in. `null` pins the
     * global row, `undefined` leaves the realm open. An owning client
     * fixes the realm on its own.
     */
    realmKey?: string | null,
    /**
     * The owning client: its id, or its name in `realmKey`.
     */
    clientKey?: string,
};

export type ClientOwnedRowKeyContext<T extends ObjectLiteral> = {
    repository: Pick<IEntityRepository<T>, 'findOneBy'>,
    realmRepository: Pick<IRealmRepository, 'resolveId'>,
    clientRepository: Pick<IEntityRepository<Client>, 'findOneBy'>,
};
