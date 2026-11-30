/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    TranslatorTranslationAppKey,
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import { EntityType, PermissionName } from '@authup/core-kit';
import { TOKEN_EXCHANGE_CAPABILITY_ACCESS_PERMISSIONS } from '../permissions.ts';
import { LayoutSection } from './sections.ts';
import {
    buildActivitySummary,
    buildJunctionSummary,
    summarizeUserAuthenticators,
    summarizeUserIdentityProviderAccounts,
    summarizeUserSessions,
} from './summaries.ts';
import type { AssignedJunction, RecordView } from './types.ts';


type EntityKeyName = keyof typeof TranslatorTranslationEntityKey;

function entityLabel(key: EntityKeyName): RecordView['label'] {
    return {
        namespace: TranslatorTranslationNamespace.ENTITY,
        key: TranslatorTranslationEntityKey[key],
        count: 2,
    };
}

/** An assigned-only view over a junction, gated on the junction service's own read set. */
function assignedView(
    key: string,
    label: EntityKeyName,
    junction: AssignedJunction,
    permissions: PermissionName[],
): RecordView {
    return {
        key,
        tab: 'access',
        label: entityLabel(label),
        permissions,
        component: () => import('../../components/record/AssignedView.vue').then((m) => m.default),
        props: { junction },
        summary: buildJunctionSummary(junction),
    };
}

/** The changes view and its Overview panel of a section's entity type. */
function changesView(entityType: EntityType): RecordView {
    return {
        key: 'changes',
        tab: 'activity',
        label: {
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ACTIVITY_CHANGES,
        },
        permissions: [PermissionName.EVENT_READ],
        component: () => import('../../components/record/ActivityView.vue').then((m) => m.default),
        props: { entityType, direction: 'changes' },
        summaryLabel: {
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ACTIVITY_RECENT,
        },
        summary: buildActivitySummary(entityType),
    };
}

const CLIENT_ROLE_PERMISSIONS = [
    PermissionName.CLIENT_ROLE_READ,
    PermissionName.CLIENT_ROLE_UPDATE,
    PermissionName.CLIENT_ROLE_DELETE,
];
const CLIENT_PERMISSION_PERMISSIONS = [
    PermissionName.CLIENT_PERMISSION_CREATE,
    PermissionName.CLIENT_PERMISSION_DELETE,
];
const CLIENT_SCOPE_PERMISSIONS = [
    PermissionName.CLIENT_SCOPE_READ,
    PermissionName.CLIENT_READ,
    PermissionName.CLIENT_UPDATE,
    PermissionName.CLIENT_DELETE,
];
const ROLE_PERMISSION_PERMISSIONS = [
    PermissionName.ROLE_PERMISSION_DELETE,
    PermissionName.ROLE_PERMISSION_READ,
];
const USER_ROLE_PERMISSIONS = [
    PermissionName.USER_ROLE_READ,
    PermissionName.USER_ROLE_CREATE,
    PermissionName.USER_ROLE_UPDATE,
];
const USER_PERMISSION_PERMISSIONS = [
    PermissionName.USER_PERMISSION_CREATE,
    PermissionName.USER_PERMISSION_DELETE,
    PermissionName.USER_PERMISSION_READ,
];
const PERMISSION_POLICY_PERMISSIONS = [
    PermissionName.PERMISSION_READ,
    PermissionName.PERMISSION_UPDATE,
];
const IDENTITY_PROVIDER_ROLE_PERMISSIONS = [
    PermissionName.IDENTITY_PROVIDER_ROLE_READ,
    PermissionName.IDENTITY_PROVIDER_READ,
    PermissionName.IDENTITY_PROVIDER_UPDATE,
    PermissionName.IDENTITY_PROVIDER_DELETE,
];

/**
 * The views each section's record page holds, grouped by tab. The first
 * visible view of a tab is the one `?view=` falls back to.
 */
export const RecordViewSections: Partial<Record<LayoutSection, RecordView[]>> = {
    [LayoutSection.USERS]: [
        {
            key: 'roles',
            tab: 'access',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.ROLE,
                count: 2,
            },
            component: () => import('../../components/record/AssignedView.vue').then((m) => m.default),
            permissions: USER_ROLE_PERMISSIONS,
            props: { junction: 'userRole' },
            summary: buildJunctionSummary('userRole'),
        },
        {
            key: 'permissions',
            tab: 'access',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.PERMISSION,
                count: 2,
            },
            component: () => import('../../components/record/AssignedView.vue').then((m) => m.default),
            permissions: USER_PERMISSION_PERMISSIONS,
            props: { junction: 'userPermission' },
            summary: buildJunctionSummary('userPermission'),
        },
        {
            key: 'sessions',
            tab: 'security',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.SESSION,
                count: 2,
            },
            permissions: [PermissionName.SESSION_READ],
            component: () => import('../../pages/users/[id]/sessions.vue').then((m) => m.default),
            summary: summarizeUserSessions,
        },
        {
            key: 'authenticators',
            tab: 'security',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.AUTHENTICATOR,
            },
            permissions: [PermissionName.USER_AUTHENTICATOR_READ],
            component: () => import('../../pages/users/[id]/authenticators.vue').then((m) => m.default),
            summary: summarizeUserAuthenticators,
        },
        {
            key: 'identity-provider-accounts',
            tab: 'security',
            label: {
                namespace: TranslatorTranslationNamespace.ENTITY,
                key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER_ACCOUNT,
                count: 2,
            },
            permissions: [PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ],
            component: () => import('../../pages/users/[id]/identity-provider-accounts.vue').then((m) => m.default),
            summary: summarizeUserIdentityProviderAccounts,
        },
        {
            key: 'changes',
            tab: 'activity',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_CHANGES,
            },
            permissions: [PermissionName.EVENT_READ],
            component: () => import('../../components/record/ActivityView.vue').then((m) => m.default),
            props: { entityType: EntityType.USER, direction: 'changes' },
            summaryLabel: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_RECENT,
            },
            summary: buildActivitySummary(EntityType.USER),
        },
        {
            key: 'actions',
            tab: 'activity',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_ACTIONS,
            },
            permissions: [PermissionName.EVENT_READ],
            component: () => import('../../components/record/ActivityView.vue').then((m) => m.default),
            props: { entityType: EntityType.USER, direction: 'actions' },
        },
    ],
    [LayoutSection.CLIENTS]: [
        assignedView('roles', 'ROLE', 'clientRole', CLIENT_ROLE_PERMISSIONS),
        assignedView('permissions', 'PERMISSION', 'clientPermission', CLIENT_PERMISSION_PERMISSIONS),
        assignedView('scopes', 'SCOPE', 'clientScope', CLIENT_SCOPE_PERMISSIONS),
        {
            key: 'token-exchange-capabilities',
            tab: 'security',
            label: entityLabel('CLIENT_TOKEN_EXCHANGE_CAPABILITY'),
            permissions: TOKEN_EXCHANGE_CAPABILITY_ACCESS_PERMISSIONS as PermissionName[],
            component: () => import('../../pages/clients/[id]/token-exchange-capabilities.vue').then((m) => m.default),
        },
        {
            key: 'sessions',
            tab: 'security',
            label: entityLabel('SESSION'),
            permissions: [PermissionName.SESSION_READ],
            component: () => import('../../pages/users/[id]/sessions.vue').then((m) => m.default),
            props: { filterKey: 'clientId' },
        },
        changesView(EntityType.CLIENT),
        {
            key: 'actions',
            tab: 'activity',
            label: {
                namespace: TranslatorTranslationNamespace.APP,
                key: TranslatorTranslationAppKey.ACTIVITY_ACTIONS,
            },
            permissions: [PermissionName.EVENT_READ],
            component: () => import('../../components/record/ActivityView.vue').then((m) => m.default),
            props: { entityType: EntityType.CLIENT, direction: 'actions' },
        },
    ],
    [LayoutSection.ROLES]: [
        assignedView('permissions', 'PERMISSION', 'rolePermission', ROLE_PERMISSION_PERMISSIONS),
        assignedView('users', 'USER', 'userRole:byRole', USER_ROLE_PERMISSIONS),
        assignedView('clients', 'CLIENT', 'clientRole:byRole', CLIENT_ROLE_PERMISSIONS),
        changesView(EntityType.ROLE),
    ],
    [LayoutSection.PERMISSIONS]: [
        assignedView('policies', 'POLICY', 'permissionPolicy', PERMISSION_POLICY_PERMISSIONS),
        assignedView('roles', 'ROLE', 'rolePermission:byPermission', ROLE_PERMISSION_PERMISSIONS),
        assignedView('users', 'USER', 'userPermission:byPermission', USER_PERMISSION_PERMISSIONS),
        assignedView('clients', 'CLIENT', 'clientPermission:byPermission', CLIENT_PERMISSION_PERMISSIONS),
        changesView(EntityType.PERMISSION),
    ],
    [LayoutSection.SCOPES]: [
        assignedView('clients', 'CLIENT', 'clientScope:byScope', CLIENT_SCOPE_PERMISSIONS),
        changesView(EntityType.SCOPE),
    ],
    [LayoutSection.IDENTITY_PROVIDERS]: [
        assignedView('roles', 'ROLE', 'identityProviderRoleMapping', IDENTITY_PROVIDER_ROLE_PERMISSIONS),
        changesView(EntityType.IDENTITY_PROVIDER),
    ],
};
