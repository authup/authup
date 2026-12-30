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
import {
    AClientCertificateIdentitiesView,
    AClientTokenExchangeCapabilitiesView,
    AIdentityProviderRolesView,
    AJunctionAssignments,
    ASessionTokensView,
    AUserIdentityProviderAccountsView,
    CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS,
    CLIENT_PERMISSION_JUNCTION,
    CLIENT_ROLE_JUNCTION,
    CLIENT_SCOPE_JUNCTION,
    IDENTITY_PROVIDER_ROLE_MAPPING_JUNCTION,
    PERMISSION_CLIENT_JUNCTION,
    PERMISSION_POLICY_JUNCTION,
    PERMISSION_ROLE_JUNCTION,
    PERMISSION_USER_JUNCTION,
    ROLE_CLIENT_JUNCTION,
    ROLE_PERMISSION_JUNCTION,
    ROLE_USER_JUNCTION,
    SCOPE_CLIENT_JUNCTION,
    TOKEN_EXCHANGE_CAPABILITY_ACCESS_PERMISSIONS,
    USER_PERMISSION_JUNCTION,
    USER_ROLE_JUNCTION,
    buildActivitySummary,
    buildJunctionSummary,
    summarizeSessionTokens,
    summarizeUserAuthenticators,
    summarizeUserIdentityProviderAccounts,
    summarizeUserSessions,
} from '@authup/client-web-components';
import type { JunctionDefinition } from '@authup/client-web-components';
import type { RecordView } from './types.ts';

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
    definition: JunctionDefinition,
    permissions: PermissionName[],
    checkSubject?: 'user' | 'client',
): RecordView {
    return {
        key,
        tab: 'access',
        label: entityLabel(label),
        permissions,
        component: async () => AJunctionAssignments,
        props: { definition, ...(checkSubject ? { checkSubject } : {}) },
        summary: buildJunctionSummary(definition),
    };
}

/** The activity view and its Overview panel of a section's entity type. */
function activityView(entityType: EntityType): RecordView {
    return {
        key: 'events',
        tab: 'activity',
        label: entityLabel('EVENT'),
        permissions: [PermissionName.EVENT_READ],
        component: () => import('./ActivityView.vue').then((m) => m.default),
        props: { entityType },
        summaryLabel: {
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.ACTIVITY_RECENT,
        },
        summary: buildActivitySummary(entityType),
    };
}

const CLIENT_ROLE_PERMISSIONS = [
    PermissionName.CLIENT_ROLE_READ,
    PermissionName.CLIENT_ROLE_CREATE,
    PermissionName.CLIENT_ROLE_UPDATE,
    PermissionName.CLIENT_ROLE_DELETE,
];
const CLIENT_PERMISSION_PERMISSIONS = [
    PermissionName.CLIENT_PERMISSION_READ,
    PermissionName.CLIENT_PERMISSION_CREATE,
    PermissionName.CLIENT_PERMISSION_UPDATE,
    PermissionName.CLIENT_PERMISSION_DELETE,
];
const CLIENT_SCOPE_PERMISSIONS = [
    PermissionName.CLIENT_SCOPE_READ,
    PermissionName.CLIENT_READ,
    PermissionName.CLIENT_UPDATE,
    PermissionName.CLIENT_DELETE,
];
const ROLE_PERMISSION_PERMISSIONS = [
    PermissionName.ROLE_PERMISSION_READ,
    PermissionName.ROLE_PERMISSION_CREATE,
    PermissionName.ROLE_PERMISSION_UPDATE,
    PermissionName.ROLE_PERMISSION_DELETE,
];
const USER_ROLE_PERMISSIONS = [
    PermissionName.USER_ROLE_READ,
    PermissionName.USER_ROLE_CREATE,
    PermissionName.USER_ROLE_UPDATE,
    PermissionName.USER_ROLE_DELETE,
];
const USER_PERMISSION_PERMISSIONS = [
    PermissionName.USER_PERMISSION_READ,
    PermissionName.USER_PERMISSION_CREATE,
    PermissionName.USER_PERMISSION_UPDATE,
    PermissionName.USER_PERMISSION_DELETE,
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

// The views of each built-in section's record page, grouped by tab. A bare tab
// route opens its first visible view.

export const USERS_VIEWS : RecordView[] = [
    assignedView('roles', 'ROLE', USER_ROLE_JUNCTION, USER_ROLE_PERMISSIONS),
    assignedView('permissions', 'PERMISSION', USER_PERMISSION_JUNCTION, USER_PERMISSION_PERMISSIONS, 'user'),
    {
        key: 'sessions',
        tab: 'security',
        label: entityLabel('SESSION'),
        permissions: [PermissionName.SESSION_READ],
        component: () => import('./views/SessionsView.vue').then((m) => m.default),
        props: (entity) => ({ entityId: entity.id, entityType: 'user' }),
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
        component: () => import('./views/UserAuthenticatorsView.vue').then((m) => m.default),
        summary: summarizeUserAuthenticators,
    },
    {
        key: 'identity-provider-accounts',
        tab: 'security',
        label: entityLabel('IDENTITY_PROVIDER_ACCOUNT'),
        permissions: [PermissionName.IDENTITY_PROVIDER_ACCOUNT_READ],
        component: async () => AUserIdentityProviderAccountsView,
        props: (entity) => ({ userId: entity.id }),
        summary: summarizeUserIdentityProviderAccounts,
    },
    activityView(EntityType.USER),
];

export const CLIENTS_VIEWS : RecordView[] = [
    assignedView('roles', 'ROLE', CLIENT_ROLE_JUNCTION, CLIENT_ROLE_PERMISSIONS),
    assignedView('permissions', 'PERMISSION', CLIENT_PERMISSION_JUNCTION, CLIENT_PERMISSION_PERMISSIONS, 'client'),
    assignedView('scopes', 'SCOPE', CLIENT_SCOPE_JUNCTION, CLIENT_SCOPE_PERMISSIONS),
    {
        key: 'token-exchange-capabilities',
        tab: 'security',
        label: entityLabel('CLIENT_TOKEN_EXCHANGE_CAPABILITY'),
        permissions: TOKEN_EXCHANGE_CAPABILITY_ACCESS_PERMISSIONS,
        component: async () => AClientTokenExchangeCapabilitiesView,
    },
    {
        key: 'certificate-identities',
        tab: 'security',
        label: entityLabel('CLIENT_CERTIFICATE_IDENTITY'),
        permissions: CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS,
        component: async () => AClientCertificateIdentitiesView,
    },
    {
        key: 'sessions',
        tab: 'security',
        label: entityLabel('SESSION'),
        permissions: [PermissionName.SESSION_READ],
        component: () => import('./views/SessionsView.vue').then((m) => m.default),
        props: (entity) => ({ entityId: entity.id, entityType: 'client' }),
    },
    {
        key: 'authorization',
        aliases: ['url'],
        tab: 'security',
        label: {
            namespace: TranslatorTranslationNamespace.APP,
            key: TranslatorTranslationAppKey.CLIENT_AUTHORIZATION,
        },
        permissions: [PermissionName.CLIENT_SCOPE_READ],
        component: () => import('./ClientAuthorization.vue').then((m) => m.default),
    },
    activityView(EntityType.CLIENT),
];

export const ROLES_VIEWS : RecordView[] = [
    assignedView('permissions', 'PERMISSION', ROLE_PERMISSION_JUNCTION, ROLE_PERMISSION_PERMISSIONS),
    assignedView('users', 'USER', ROLE_USER_JUNCTION, USER_ROLE_PERMISSIONS),
    assignedView('clients', 'CLIENT', ROLE_CLIENT_JUNCTION, CLIENT_ROLE_PERMISSIONS),
    activityView(EntityType.ROLE),
];

export const PERMISSIONS_VIEWS : RecordView[] = [
    assignedView('policies', 'POLICY', PERMISSION_POLICY_JUNCTION, PERMISSION_POLICY_PERMISSIONS),
    assignedView('roles', 'ROLE', PERMISSION_ROLE_JUNCTION, ROLE_PERMISSION_PERMISSIONS),
    assignedView('users', 'USER', PERMISSION_USER_JUNCTION, USER_PERMISSION_PERMISSIONS),
    assignedView('clients', 'CLIENT', PERMISSION_CLIENT_JUNCTION, CLIENT_PERMISSION_PERMISSIONS),
    activityView(EntityType.PERMISSION),
];

export const SCOPES_VIEWS : RecordView[] = [
    assignedView('clients', 'CLIENT', SCOPE_CLIENT_JUNCTION, CLIENT_SCOPE_PERMISSIONS),
    activityView(EntityType.SCOPE),
];

export const IDENTITY_PROVIDERS_VIEWS : RecordView[] = [
    {
        // Not the assigned view: a mapping carries a claim condition it cannot edit.
        key: 'roles',
        tab: 'access',
        label: entityLabel('ROLE'),
        permissions: IDENTITY_PROVIDER_ROLE_PERMISSIONS,
        component: async () => AIdentityProviderRolesView,
        props: (entity) => ({ providerId: entity.id }),
        summary: buildJunctionSummary(IDENTITY_PROVIDER_ROLE_MAPPING_JUNCTION),
    },
    activityView(EntityType.IDENTITY_PROVIDER),
];

export const SESSIONS_VIEWS : RecordView[] = [
    {
        key: 'tokens',
        tab: 'security',
        label: entityLabel('SESSION_TOKEN'),
        permissions: [PermissionName.SESSION_READ],
        component: async () => ASessionTokensView,
        props: (entity) => ({ sessionId: entity.id }),
        summary: summarizeSessionTokens,
    },
    activityView(EntityType.SESSION),
];
