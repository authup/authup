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
import { AdminRouteMetaKey, AdminRouteName } from '../route/constants.ts';
import { defineAdminSection } from './module.ts';
import { AdminSectionName } from './name.ts';
import type { AdminSection } from './types.ts';
import { buildAdminSectionURL } from './url.ts';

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
        pages: {
            collection: {
                component: () => import('../pages/realms/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.REALM_READ,
                    PermissionName.REALM_UPDATE,
                    PermissionName.REALM_DELETE,
                    PermissionName.REALM_CREATE,
                ],
            },
            list: () => import('../pages/realms/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/realms/add.vue').then((m) => m.default),
                permissions: [PermissionName.REALM_CREATE],
            },
            record: {
                component: () => import('../pages/realms/record.vue').then((m) => m.default),
                permissions: [PermissionName.REALM_UPDATE],
            },
            overview: () => import('../pages/realms/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/clients/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.CLIENT_READ,
                    PermissionName.CLIENT_UPDATE,
                    PermissionName.CLIENT_DELETE,
                    PermissionName.CLIENT_CREATE,
                ],
            },
            list: () => import('../pages/clients/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/clients/add.vue').then((m) => m.default),
                permissions: [PermissionName.CLIENT_CREATE],
            },
            record: {
                component: () => import('../pages/clients/record.vue').then((m) => m.default),
                permissions: [PermissionName.CLIENT_UPDATE],
            },
            overview: () => import('../pages/clients/overview.vue').then((m) => m.default),
        },
        routes: ({
            base,
            section,
            meta,
        }) => [{
            path: buildAdminSectionURL(base, section, 'test', 'callback'),
            name: AdminRouteName.CLIENT_TEST_CALLBACK,
            component: () => import('../pages/clients/test-callback.vue').then((m) => m.default),
            meta: { ...meta(), [AdminRouteMetaKey.IGNORE_AUTHORIZATION_CODE]: true },
        }],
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
        pages: {
            collection: {
                component: () => import('../pages/scopes/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.SCOPE_READ,
                    PermissionName.SCOPE_UPDATE,
                    PermissionName.SCOPE_DELETE,
                    PermissionName.SCOPE_CREATE,
                ],
            },
            list: () => import('../pages/scopes/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/scopes/add.vue').then((m) => m.default),
                permissions: [PermissionName.SCOPE_CREATE],
            },
            record: {
                component: () => import('../pages/scopes/record.vue').then((m) => m.default),
                permissions: [PermissionName.SCOPE_UPDATE],
            },
            overview: () => import('../pages/scopes/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/identity-providers/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.IDENTITY_PROVIDER_READ,
                    PermissionName.IDENTITY_PROVIDER_UPDATE,
                    PermissionName.IDENTITY_PROVIDER_DELETE,
                    PermissionName.IDENTITY_PROVIDER_CREATE,
                ],
            },
            list: () => import('../pages/identity-providers/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/identity-providers/add.vue').then((m) => m.default),
                permissions: [PermissionName.IDENTITY_PROVIDER_CREATE],
            },
            record: {
                component: () => import('../pages/identity-providers/record.vue').then((m) => m.default),
                permissions: [PermissionName.IDENTITY_PROVIDER_UPDATE],
            },
            overview: () => import('../pages/identity-providers/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/keys/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.KEY_READ,
                    PermissionName.KEY_UPDATE,
                    PermissionName.KEY_DELETE,
                    PermissionName.KEY_CREATE,
                ],
            },
            list: () => import('../pages/keys/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/keys/add.vue').then((m) => m.default),
                permissions: [
                    PermissionName.KEY_CREATE,
                ],
            },
            record: {
                component: () => import('../pages/keys/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.KEY_UPDATE,
                ],
            },
            overview: () => import('../pages/keys/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/trust-anchors/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.KEY_READ,
                    PermissionName.KEY_UPDATE,
                    PermissionName.KEY_DELETE,
                    PermissionName.KEY_CREATE,
                ],
            },
            list: () => import('../pages/trust-anchors/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/trust-anchors/add.vue').then((m) => m.default),
                permissions: [
                    PermissionName.KEY_CREATE,
                ],
            },
            record: {
                component: () => import('../pages/trust-anchors/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.KEY_UPDATE,
                ],
            },
        },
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
        pages: {
            collection: {
                component: () => import('../pages/users/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.USER_READ,
                    PermissionName.USER_UPDATE,
                    PermissionName.USER_DELETE,
                    PermissionName.USER_CREATE,
                ],
            },
            list: () => import('../pages/users/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/users/add.vue').then((m) => m.default),
                permissions: [PermissionName.USER_CREATE],
            },
            record: {
                component: () => import('../pages/users/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.USER_UPDATE,
                    PermissionName.USER_ROLE_CREATE,
                    PermissionName.USER_ROLE_UPDATE,
                    PermissionName.USER_ROLE_DELETE,
                ],
            },
            overview: () => import('../pages/users/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/paths/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.PATH_READ,
                    PermissionName.PATH_UPDATE,
                    PermissionName.PATH_DELETE,
                    PermissionName.PATH_CREATE,
                ],
            },
            list: () => import('../pages/paths/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/paths/add.vue').then((m) => m.default),
                permissions: [
                    PermissionName.PATH_CREATE,
                ],
            },
            record: {
                component: () => import('../pages/paths/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.PATH_UPDATE,
                ],
            },
            overview: () => import('../pages/paths/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/roles/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.ROLE_READ,
                    PermissionName.ROLE_UPDATE,
                    PermissionName.ROLE_DELETE,
                    PermissionName.ROLE_CREATE,
                ],
            },
            list: () => import('../pages/roles/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/roles/add.vue').then((m) => m.default),
                permissions: [PermissionName.ROLE_CREATE],
            },
            record: {
                component: () => import('../pages/roles/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.ROLE_UPDATE,
                    PermissionName.USER_ROLE_CREATE,
                    PermissionName.USER_ROLE_UPDATE,
                    PermissionName.USER_ROLE_DELETE,
                ],
            },
            overview: () => import('../pages/roles/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/policies/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.PERMISSION_READ,
                    PermissionName.PERMISSION_UPDATE,
                    PermissionName.PERMISSION_DELETE,
                    PermissionName.PERMISSION_CREATE,
                ],
            },
            list: () => import('../pages/policies/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/policies/add.vue').then((m) => m.default),
                permissions: [PermissionName.PERMISSION_CREATE],
            },
            record: {
                component: () => import('../pages/policies/record.vue').then((m) => m.default),
                permissions: [PermissionName.PERMISSION_UPDATE],
            },
            overview: () => import('../pages/policies/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/permissions/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.PERMISSION_READ,
                    PermissionName.PERMISSION_UPDATE,
                    PermissionName.PERMISSION_DELETE,
                    PermissionName.PERMISSION_CREATE,
                ],
            },
            list: () => import('../pages/permissions/list.vue').then((m) => m.default),
            add: {
                component: () => import('../pages/permissions/add.vue').then((m) => m.default),
                permissions: [PermissionName.PERMISSION_CREATE],
            },
            record: {
                component: () => import('../pages/permissions/record.vue').then((m) => m.default),
                permissions: [PermissionName.PERMISSION_UPDATE],
            },
            overview: () => import('../pages/permissions/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/sessions/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.SESSION_READ,
                ],
            },
            list: () => import('../pages/sessions/list.vue').then((m) => m.default),
            record: {
                component: () => import('../pages/sessions/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.SESSION_READ,
                ],
            },
            overview: () => import('../pages/sessions/overview.vue').then((m) => m.default),
        },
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
        pages: {
            collection: {
                component: () => import('../pages/events/collection.vue').then((m) => m.default),
                permissions: [
                    PermissionName.EVENT_READ,
                ],
            },
            list: () => import('../pages/events/list.vue').then((m) => m.default),
            record: {
                component: () => import('../pages/events/record.vue').then((m) => m.default),
                permissions: [
                    PermissionName.EVENT_READ,
                ],
            },
        },
    }),
];
