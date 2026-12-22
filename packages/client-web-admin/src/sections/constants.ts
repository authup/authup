/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import {
    TranslatorTranslationEntityKey,
    TranslatorTranslationNamespace,
} from '@authup/i18n';
import {
    CLIENTS_VIEWS,
    IDENTITY_PROVIDERS_VIEWS,
    PERMISSIONS_VIEWS,
    ROLES_VIEWS,
    SCOPES_VIEWS,
    SESSIONS_VIEWS,
    USERS_VIEWS,
} from '../record/registry.ts';
import { defineAdminSection } from './module.ts';
import type { AdminSection } from './types.ts';

/**
 * The entity sections that own a top-level route group
 * (`/clients`, `/users`, ...).
 */
export enum AdminSectionName {
    REALMS = 'realms',
    CLIENTS = 'clients',
    SCOPES = 'scopes',
    IDENTITY_PROVIDERS = 'identity-providers',
    KEYS = 'keys',
    TRUST_ANCHORS = 'trust-anchors',
    USERS = 'users',
    PATHS = 'paths',
    ROLES = 'roles',
    POLICIES = 'policies',
    PERMISSIONS = 'permissions',
    SESSIONS = 'sessions',
    EVENTS = 'events',
}

/** The built-in sections, in sidebar order. */
export const adminSections : AdminSection[] = [
    defineAdminSection({
        name: AdminSectionName.REALMS,
        path: 'realms',
        icon: 'fa6-solid:building',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.REALM,
            count: 2,
        },
        fallbackLabel: 'Realms',
        permissions: [
            PermissionName.REALM_READ,
            PermissionName.REALM_CREATE,
            PermissionName.REALM_UPDATE,
            PermissionName.REALM_DELETE,
        ],
    }),
    defineAdminSection({
        name: AdminSectionName.CLIENTS,
        path: 'clients',
        icon: 'fa6-solid:cube',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.CLIENT,
            count: 2,
        },
        fallbackLabel: 'Clients',
        permissions: [
            PermissionName.CLIENT_READ,
            PermissionName.CLIENT_CREATE,
            PermissionName.CLIENT_UPDATE,
            PermissionName.CLIENT_DELETE,
        ],
        views: CLIENTS_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.SCOPES,
        path: 'scopes',
        icon: 'fa6-solid:meteor',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.SCOPE,
            count: 2,
        },
        fallbackLabel: 'Scopes',
        permissions: [
            PermissionName.SCOPE_READ,
            PermissionName.SCOPE_CREATE,
            PermissionName.SCOPE_UPDATE,
            PermissionName.SCOPE_DELETE,
        ],
        views: SCOPES_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.IDENTITY_PROVIDERS,
        path: 'identity-providers',
        icon: 'fa6-solid:atom',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.IDENTITY_PROVIDER,
            count: 2,
        },
        fallbackLabel: 'Identity Providers',
        permissions: [
            PermissionName.IDENTITY_PROVIDER_READ,
            PermissionName.IDENTITY_PROVIDER_CREATE,
            PermissionName.IDENTITY_PROVIDER_UPDATE,
            PermissionName.IDENTITY_PROVIDER_DELETE,
        ],
        views: IDENTITY_PROVIDERS_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.KEYS,
        path: 'keys',
        icon: 'fa6-solid:key',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.KEY,
            count: 2,
        },
        fallbackLabel: 'Keys',
        permissions: [
            PermissionName.KEY_READ,
            PermissionName.KEY_CREATE,
            PermissionName.KEY_UPDATE,
            PermissionName.KEY_DELETE,
        ],
    }),
    defineAdminSection({
        name: AdminSectionName.TRUST_ANCHORS,
        path: 'trust-anchors',
        icon: 'fa6-solid:certificate',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.TRUST_ANCHOR,
            count: 2,
        },
        fallbackLabel: 'Trusted CAs',
        permissions: [
            PermissionName.KEY_READ,
            PermissionName.KEY_CREATE,
            PermissionName.KEY_UPDATE,
            PermissionName.KEY_DELETE,
        ],
    }),
    defineAdminSection({
        name: AdminSectionName.USERS,
        path: 'users',
        icon: 'fa6-solid:user',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.USER,
            count: 2,
        },
        fallbackLabel: 'Users',
        permissions: [
            PermissionName.USER_READ,
            PermissionName.USER_CREATE,
            PermissionName.USER_UPDATE,
            PermissionName.USER_DELETE,
        ],
        views: USERS_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.PATHS,
        path: 'paths',
        icon: 'fa6-solid:folder-tree',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.PATH,
            count: 2,
        },
        fallbackLabel: 'Paths',
        permissions: [
            PermissionName.PATH_READ,
            PermissionName.PATH_CREATE,
            PermissionName.PATH_UPDATE,
            PermissionName.PATH_DELETE,
        ],
    }),
    defineAdminSection({
        name: AdminSectionName.ROLES,
        path: 'roles',
        icon: 'fa6-solid:masks-theater',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.ROLE,
            count: 2,
        },
        fallbackLabel: 'Roles',
        permissions: [
            PermissionName.ROLE_READ,
            PermissionName.ROLE_CREATE,
            PermissionName.ROLE_UPDATE,
            PermissionName.ROLE_DELETE,
            PermissionName.ROLE_PERMISSION_READ,
            PermissionName.ROLE_PERMISSION_CREATE,
            PermissionName.ROLE_PERMISSION_DELETE,
        ],
        views: ROLES_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.POLICIES,
        path: 'policies',
        icon: 'fa6-solid:scale-balanced',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.POLICY,
            count: 2,
        },
        fallbackLabel: 'Policies',
        permissions: [
            PermissionName.PERMISSION_READ,
            PermissionName.PERMISSION_CREATE,
            PermissionName.PERMISSION_UPDATE,
            PermissionName.PERMISSION_DELETE,
        ],
    }),
    defineAdminSection({
        name: AdminSectionName.PERMISSIONS,
        path: 'permissions',
        icon: 'fa6-solid:key',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.PERMISSION,
            count: 2,
        },
        fallbackLabel: 'Permissions',
        permissions: [
            PermissionName.PERMISSION_READ,
            PermissionName.PERMISSION_CREATE,
            PermissionName.PERMISSION_UPDATE,
            PermissionName.PERMISSION_DELETE,
        ],
        views: PERMISSIONS_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.SESSIONS,
        path: 'sessions',
        icon: 'fa6-solid:desktop',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.SESSION,
            count: 2,
        },
        fallbackLabel: 'Sessions',
        permissions: [
            PermissionName.SESSION_READ,
        ],
        views: SESSIONS_VIEWS,
    }),
    defineAdminSection({
        name: AdminSectionName.EVENTS,
        path: 'events',
        icon: 'fa6-solid:clipboard-list',
        label: {
            namespace: TranslatorTranslationNamespace.ENTITY,
            key: TranslatorTranslationEntityKey.EVENT,
            count: 2,
        },
        fallbackLabel: 'Events',
        permissions: [
            PermissionName.EVENT_READ,
        ],
    }),
];
