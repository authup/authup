/*
 * Copyright (c) 2021-2021.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { DecisionStrategy } from '@authup/kit';
import type { Client } from '../client/index.ts';
import type { Policy } from '../policy/index.ts';
import type { Realm } from '../realm/index.ts';
import type { Role } from '../role/index.ts';
import type { RealmScopeValue } from './constants.ts';

export interface PermissionRelation {
    policyId: Policy['id'] | null;

    policy: Policy | null;

    /**
     * Relative realm reach of this grant (none/own/ownOrNull/any). Fail-closed
     * default `own`. See {@link REALM_SCOPE}.
     */
    realmScope: RealmScopeValue;

    permissionId: Permission['id'];

    permission: Permission;

    permissionRealmId: Realm['id'] | null;

    permissionRealm: Realm | null;
}

export interface Permission {
    id: string;

    builtIn: boolean;

    name: string;

    displayName: string | null;

    description: string | null;

    decisionStrategy: `${DecisionStrategy}` | null;

    // ------------------------------------------------------------------

    clientId: Client['id'] | null;

    client: Client | null;

    // ------------------------------------------------------------------

    realmId: Realm['id'] | null;

    realm: Realm | null;

    // ------------------------------------------------------------------

    createdAt: string;

    updatedAt: string;
}

/**
 * Where an identity's effective permission comes from: held directly, or
 * through one of its roles.
 */
export type EffectivePermissionSource = {
    type: 'direct'
} | {
    type: 'role',
    role: Pick<Role, 'id' | 'name' | 'displayName' | 'realmId' | 'clientId'>
};

/**
 * One permission an identity holds, with every source it holds it through
 * and the widest realm reach among them.
 */
export type EffectivePermission = {
    permission: Permission,
    sources: EffectivePermissionSource[],
    realmScope: RealmScopeValue
};
