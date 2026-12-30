/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Schema } from '@rapiq/core';
import type { IEntityRepository } from 'repoly';

export type OwnedDefinition = {
    id: string,
    clientId?: string | null,
};

/**
 * The definition (permission or role) a junction row binds, whose owning
 * client is the owner of the junction's record checks.
 */
export type JunctionDefinition = {
    /**
     * The junction column holding the definition id (`roleId`).
     */
    key: string,
    /**
     * The junction relation holding the definition (`role`).
     */
    relation: string,
    repository: Pick<IEntityRepository<OwnedDefinition>, 'findManyBy'>,
};

export type JunctionOwners = Map<string, string | null>;

export type JunctionReadOptions<T extends Record<string, any>> = {
    /**
     * The read permissions, as the service declares them.
     */
    names: string[],
    schema: Schema<T>,
    repository: Pick<IEntityRepository<T>, 'findMany'>,
    /**
     * The junction column holding the OWNER entity's realm.
     */
    ownerRealmKey: string,
    /**
     * Set when the junction binds a definition a client can own: its owner
     * is then the `client` of each row's check.
     */
    definition?: JunctionDefinition,
    realm: (row: T) => string | null | false,
    attributes: (row: T) => Record<string, any>,
};

export type JunctionRow = Record<string, any> & { id: string };

export type JunctionServiceOptions<T extends JunctionRow, R extends IEntityRepository<T>> = {
    repository: R,
    schema: Schema<T>,
    /**
     * The junction column holding the OWNER entity's realm.
     */
    ownerRealmKey: string,
    /**
     * Any one of them opens a read.
     */
    readPermissionNames: string[],
    deletePermissionName: string,
    /**
     * Set when the junction binds a definition a client can own.
     */
    definition?: JunctionDefinition,
};
