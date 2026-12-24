/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ObjectLiteral } from '@authup/kit';
import type { IEntityRepository } from 'repoly';
import type { ProvisioningEntityStrategyAction } from '../strategy/index.ts';

export type ProvisioningWriteRepository<E extends ObjectLiteral> = Pick<
    IEntityRepository<E>,
    'create' | 'merge' | 'save'
>;

export type ProvisioningRemoveRepository<E extends ObjectLiteral> = Pick<IEntityRepository<E>, 'remove'>;

/**
 * A plan that leaves a row behind: `existing` is the row it found.
 */
export type ProvisioningWritePlan<E extends ObjectLiteral> = {
    action: ProvisioningEntityStrategyAction.CREATE,
} | {
    action: ProvisioningEntityStrategyAction.MERGE,
    existing: E,
    /**
     * The attributes to take from the declaration. All of them when absent.
     */
    keys?: (keyof E)[],
} | {
    action: ProvisioningEntityStrategyAction.REPLACE,
    existing: E,
} | {
    action: ProvisioningEntityStrategyAction.KEEP,
    existing: E,
};

export type ProvisioningRemovePlan<E extends ObjectLiteral> = {
    action: ProvisioningEntityStrategyAction.REMOVE,
    existing: E | null,
};

export type ProvisioningPlan<E extends ObjectLiteral> = ProvisioningWritePlan<E> | ProvisioningRemovePlan<E>;

export type ProvisioningEntityResolverOptions = {
    /**
     * Whether the resolved entity carries a `clientId` column.
     *
     * Permissions and roles are client-ownable, so their lookups pin the
     * client dimension. Scopes have none, so leaving the predicate in would
     * make the query fail against the table. Defaults to true.
     */
    clientScoped?: boolean
};

export type OwnedEntityAttributes = {
    name?: string | null,
    realmId?: string | null,
    clientId?: string | null,
};

export type OwnedEntityLookupResult<T> = {
    entity: T | null,
    /**
     * The row is client-owned and stored without its client's realm.
     */
    realmless: boolean,
};
