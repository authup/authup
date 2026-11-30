/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EntityType } from '@authup/core-kit';
import { isObject } from '@authup/kit';
import type { EventReferenceInput } from './types.ts';

/**
 * Foreign-key property of an audited row -> the entity type it points at.
 * A write to the row is findable under each of them.
 */
export const EVENT_REFERENCE_KEYS : Partial<Record<`${EntityType}`, Record<string, `${EntityType}`>>> = {
    [EntityType.USER_ROLE]: { userId: EntityType.USER, roleId: EntityType.ROLE },
    [EntityType.USER_PERMISSION]: { userId: EntityType.USER, permissionId: EntityType.PERMISSION },
    [EntityType.USER_ATTRIBUTE]: { userId: EntityType.USER },
    [EntityType.USER_AUTHENTICATOR]: { userId: EntityType.USER },
    [EntityType.IDENTITY_PROVIDER_ACCOUNT]: { userId: EntityType.USER, providerId: EntityType.IDENTITY_PROVIDER },
    [EntityType.CLIENT_ROLE]: { clientId: EntityType.CLIENT, roleId: EntityType.ROLE },
    [EntityType.CLIENT_PERMISSION]: { clientId: EntityType.CLIENT, permissionId: EntityType.PERMISSION },
    [EntityType.CLIENT_SCOPE]: { clientId: EntityType.CLIENT, scopeId: EntityType.SCOPE },
    [EntityType.CLIENT_TOKEN_EXCHANGE_CAPABILITY]: { clientId: EntityType.CLIENT },
    [EntityType.ROLE_PERMISSION]: { roleId: EntityType.ROLE, permissionId: EntityType.PERMISSION },
    [EntityType.ROLE_ATTRIBUTE]: { roleId: EntityType.ROLE },
    [EntityType.PERMISSION_POLICY]: { permissionId: EntityType.PERMISSION, policyId: EntityType.POLICY },
    [EntityType.POLICY_ATTRIBUTE]: { policyId: EntityType.POLICY },
    [EntityType.IDENTITY_PROVIDER_ROLE_MAPPING]: { providerId: EntityType.IDENTITY_PROVIDER, roleId: EntityType.ROLE },
    [EntityType.IDENTITY_PROVIDER_PERMISSION_MAPPING]: {
        providerId: EntityType.IDENTITY_PROVIDER,
        permissionId: EntityType.PERMISSION,
    },
    [EntityType.IDENTITY_PROVIDER_ATTRIBUTE]: { providerId: EntityType.IDENTITY_PROVIDER },
    [EntityType.IDENTITY_PROVIDER_ATTRIBUTE_MAPPING]: { providerId: EntityType.IDENTITY_PROVIDER },
    [EntityType.CONSENT]: { userId: EntityType.USER, clientId: EntityType.CLIENT },
    [EntityType.SESSION]: { userId: EntityType.USER, clientId: EntityType.CLIENT },
    [EntityType.SESSION_TOKEN]: { sessionId: EntityType.SESSION },
};

/**
 * Foreign keys no entity type references, on any entity: a realm's or a
 * folder's activity would be every event inside it.
 */
export const EVENT_REFERENCE_EXCLUDED_KEYS = new Set<string>([
    'realmId',
    'userRealmId',
    'roleRealmId',
    'permissionRealmId',
    'policyRealmId',
    'clientRealmId',
    'providerRealmId',
    'scopeRealmId',
    'pathId',
    'parentId',
]);

/**
 * Foreign keys left unmapped on one entity type only (the same key is mapped
 * on another): the owner client of a role or permission, a junction's
 * narrowing policy, the policy gating client access, the client a token was
 * issued to.
 */
export const EVENT_REFERENCE_EXCLUDED_TYPE_KEYS : Partial<Record<`${EntityType}`, string[]>> = {
    [EntityType.ROLE]: ['clientId'],
    [EntityType.PERMISSION]: ['clientId'],
    [EntityType.ROLE_PERMISSION]: ['policyId'],
    [EntityType.CLIENT_PERMISSION]: ['policyId'],
    [EntityType.USER_PERMISSION]: ['policyId'],
    [EntityType.CLIENT]: ['accessPolicyId'],
    [EntityType.SESSION_TOKEN]: ['clientId'],
};

function pickString(rows: (Record<string, unknown> | null | undefined)[], key: string): string | undefined {
    for (const row of rows) {
        if (isObject(row) && typeof row[key] === 'string' && row[key] !== '') {
            return row[key] as string;
        }
    }

    return undefined;
}

/**
 * The row itself plus one reference per mapped foreign key. Each key is read
 * from the first row carrying it, so a delete (which publishes a row stripped
 * of its keys) falls back to the previous one.
 */
export function buildEventReferences(
    type: string,
    id: string | null,
    ...rows: (Record<string, unknown> | null | undefined)[]
): EventReferenceInput[] {
    const references : EventReferenceInput[] = [];
    const seen = new Set<string>();

    const add = (refType: string, refId: string | undefined | null) => {
        if (!refId) {
            return;
        }

        const key = `${refType}\0${refId}`;

        if (seen.has(key)) {
            return;
        }

        seen.add(key);
        references.push({ refType, refId });
    };

    add(type, id);

    const keys = EVENT_REFERENCE_KEYS[type as `${EntityType}`] ?? {};

    for (const [key, target] of Object.entries(keys)) {
        add(target, pickString(rows, key));
    }

    return references;
}
