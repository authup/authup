/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import {
    ADMIN_RECORD_VIEW_TABS,
    ARecordTabPage,
    ARecordViewPage,
    AdminRouteMetaKey,
    AdminRouteName,
    AdminSectionName,
    adminSections,
    findAdminSection,
} from '@authup/client-web-admin';
import type { RouteRecordRaw, Router } from 'vue-router';
import { createRouter, createWebHistory } from 'vue-router';
import { defineComponent } from 'vue';

declare module 'vue-router' {
    interface RouteMeta {
        [AdminRouteMetaKey.REQUIRED_LOGGED_IN]?: boolean,
        [AdminRouteMetaKey.REQUIRED_LOGGED_OUT]?: boolean,
        [AdminRouteMetaKey.REQUIRED_PERMISSIONS]?: string[],
        layout?: 'default' | 'auth',
        /** The key of the record view a route opens. */
        [AdminRouteMetaKey.RECORD_VIEW]?: string,
    }
}

/**
 * Logged-in page, optionally gated on ANY of the given permissions (the
 * guard evaluates `preEvaluateOneOf`).
 */
function auth(permissions?: `${PermissionName}`[]) {
    return {
        [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
        ...(permissions ? { [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: permissions } : {}),
    };
}

/** The four CRUD permissions of an entity family. */
function crud(entity: string) : `${PermissionName}`[] {
    return [
        `${entity}_read`,
        `${entity}_update`,
        `${entity}_delete`,
        `${entity}_create`,
    ] as `${PermissionName}`[];
}

/** The bare tab route: `ARecordTabPage` replaces it with the first visible view. */
const TabIndex = defineComponent({ render: () => null });

/**
 * The child routes of a record page: one per tab holding a view of the
 * section, with one child route per view, plus a redirect from every retired
 * per-relation route and every `?view=` link onto its tab and view, so
 * bookmarks keep working.
 */
function recordTabRoutes(section: AdminSectionName) : RouteRecordRaw[] {
    const views = findAdminSection(adminSections, section)?.views ?? [];
    const tabs = ADMIN_RECORD_VIEW_TABS.filter((tab) => views.some((view) => view.tab === tab));

    return [
        ...tabs.map((tab) : RouteRecordRaw => {
            const tabViews = views.filter((view) => view.tab === tab);

            return {
                path: tab,
                component: ARecordTabPage,
                props: { section, tab },
                children: [
                    {
                        path: '',
                        component: TabIndex,
                        beforeEnter: (to) => {
                            const { view, ...query } = to.query;

                            const target = typeof view === 'string' ?
                                tabViews.find((entry) => entry.key === view || entry.aliases?.includes(view)) :
                                undefined;

                            if (target) {
                                return { path: `${to.path.replace(/\/$/, '')}/${target.key}`, query };
                            }

                            return true;
                        },
                    },
                    ...tabViews.map((view) : RouteRecordRaw => ({
                        path: view.key,
                        component: ARecordViewPage,
                        props: { section, view: view.key },
                        meta: { [AdminRouteMetaKey.RECORD_VIEW]: view.key },
                    })),
                    ...tabViews.flatMap((view) => (view.aliases ?? []).map((alias) : RouteRecordRaw => ({
                        path: alias,
                        redirect: (to) => ({
                            path: `/${section}/${to.params.id}/${view.tab}/${view.key}`,
                            query: to.query,
                        }),
                    }))),
                ],
            };
        }),
        ...views.flatMap((view) => [view.key, ...(view.aliases ?? [])]
            .map((path) => ({ view, path }))).map(({ view, path }) : RouteRecordRaw => ({
            path,
            redirect: (to) => ({
                path: `/${section}/${to.params.id}/${view.tab}/${view.key}`,
                query: to.query,
            }),
        })),
    ];
}

/**
 * The route table, one entry per file of `src/pages/` (laid out like the
 * former Nuxt tree): `<section>/index.vue` frames the collection routes
 * (overview + add), `<section>/[id].vue` frames the record routes (the
 * Overview plus one route per tab, whose views the section of
 * `@authup/client-web-admin` names). Every page is a lazy import, so each
 * keeps its own chunk.
 */
export const routes : RouteRecordRaw[] = [
    {
        path: '/',
        component: () => import('./pages/index.vue'),
        meta: auth(),
    },
    {
        path: '/login',
        component: () => import('./pages/login/index.vue'),
        meta: { [AdminRouteMetaKey.REQUIRED_LOGGED_OUT]: true, layout: 'auth' },
    },
    {
        path: '/login/callback',
        component: () => import('./pages/login/callback.vue'),
        meta: { ...auth(), layout: 'auth' },
    },
    {
        path: '/logout',
        component: () => import('./pages/logout.vue'),
        meta: { layout: 'auth' },
    },
    {
        path: '/settings/:path(.*)*',
        component: () => import('./pages/settings/[[...path]].vue'),
        meta: auth(),
    },

    // ------------------------------------------------------------

    {
        path: '/clients',
        component: () => import('./pages/clients/index.vue'),
        meta: auth(crud('client')),
        children: [
            { path: '', component: () => import('./pages/clients/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/clients/index/add.vue'),
                meta: auth([PermissionName.CLIENT_CREATE]),
            },
        ],
    },
    {
        path: '/clients/test/callback',
        name: AdminRouteName.CLIENT_TEST_CALLBACK,
        component: () => import('./pages/clients/test/callback.vue'),
        meta: auth(),
    },
    {
        path: '/clients/:id',
        component: () => import('./pages/clients/[id].vue'),
        meta: auth([PermissionName.CLIENT_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/clients/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.CLIENTS),
        ],
    },

    {
        path: '/events',
        component: () => import('./pages/events/index.vue'),
        meta: auth([PermissionName.EVENT_READ]),
        children: [
            { path: '', component: () => import('./pages/events/index/index.vue') },
        ],
    },
    {
        path: '/events/:id',
        component: () => import('./pages/events/[id]/index.vue'),
        meta: auth([PermissionName.EVENT_READ]),
    },

    {
        path: '/identity-providers',
        component: () => import('./pages/identity-providers/index.vue'),
        meta: auth(crud('identity_provider')),
        children: [
            { path: '', component: () => import('./pages/identity-providers/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/identity-providers/index/add.vue'),
                meta: auth([PermissionName.IDENTITY_PROVIDER_CREATE]),
            },
        ],
    },
    {
        path: '/identity-providers/:id',
        component: () => import('./pages/identity-providers/[id].vue'),
        meta: auth([PermissionName.IDENTITY_PROVIDER_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/identity-providers/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.IDENTITY_PROVIDERS),
        ],
    },

    {
        path: '/keys',
        component: () => import('./pages/keys/index.vue'),
        meta: auth(crud('key')),
        children: [
            { path: '', component: () => import('./pages/keys/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/keys/index/add.vue'),
                meta: auth([PermissionName.KEY_CREATE]),
            },
        ],
    },
    {
        path: '/keys/:id',
        component: () => import('./pages/keys/[id].vue'),
        meta: auth([PermissionName.KEY_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/keys/[id]/index.vue') },
        ],
    },

    {
        path: '/paths',
        component: () => import('./pages/paths/index.vue'),
        meta: auth(crud('path')),
        children: [
            { path: '', component: () => import('./pages/paths/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/paths/index/add.vue'),
                meta: auth([PermissionName.PATH_CREATE]),
            },
        ],
    },
    {
        path: '/paths/:id',
        component: () => import('./pages/paths/[id].vue'),
        meta: auth([PermissionName.PATH_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/paths/[id]/index.vue') },
        ],
    },

    {
        path: '/permissions',
        component: () => import('./pages/permissions/index.vue'),
        meta: auth(crud('permission')),
        children: [
            { path: '', component: () => import('./pages/permissions/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/permissions/index/add.vue'),
                meta: auth([PermissionName.PERMISSION_CREATE]),
            },
        ],
    },
    {
        path: '/permissions/:id',
        component: () => import('./pages/permissions/[id].vue'),
        meta: auth([PermissionName.PERMISSION_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/permissions/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.PERMISSIONS),
        ],
    },

    {
        path: '/policies',
        component: () => import('./pages/policies/index.vue'),
        meta: auth(crud('permission')),
        children: [
            { path: '', component: () => import('./pages/policies/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/policies/index/add.vue'),
                meta: auth([PermissionName.PERMISSION_CREATE]),
            },
        ],
    },
    {
        path: '/policies/:id',
        component: () => import('./pages/policies/[id].vue'),
        meta: auth([PermissionName.PERMISSION_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/policies/[id]/index.vue') },
        ],
    },

    {
        path: '/realms',
        component: () => import('./pages/realms/index.vue'),
        meta: auth(crud('realm')),
        children: [
            { path: '', component: () => import('./pages/realms/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/realms/index/add.vue'),
                meta: auth([PermissionName.REALM_CREATE]),
            },
        ],
    },
    {
        path: '/realms/:id',
        component: () => import('./pages/realms/[id].vue'),
        meta: auth([PermissionName.REALM_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/realms/[id]/index.vue') },
        ],
    },

    {
        path: '/roles',
        component: () => import('./pages/roles/index.vue'),
        meta: auth(crud('role')),
        children: [
            { path: '', component: () => import('./pages/roles/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/roles/index/add.vue'),
                meta: auth([PermissionName.ROLE_CREATE]),
            },
        ],
    },
    {
        path: '/roles/:id',
        component: () => import('./pages/roles/[id].vue'),
        meta: auth([
            PermissionName.ROLE_UPDATE,
            PermissionName.USER_ROLE_CREATE,
            PermissionName.USER_ROLE_UPDATE,
            PermissionName.USER_ROLE_DELETE,
        ]),
        children: [
            { path: '', component: () => import('./pages/roles/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.ROLES),
        ],
    },

    {
        path: '/scopes',
        component: () => import('./pages/scopes/index.vue'),
        meta: auth(crud('scope')),
        children: [
            { path: '', component: () => import('./pages/scopes/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/scopes/index/add.vue'),
                meta: auth([PermissionName.SCOPE_CREATE]),
            },
        ],
    },
    {
        path: '/scopes/:id',
        component: () => import('./pages/scopes/[id].vue'),
        meta: auth([PermissionName.SCOPE_UPDATE]),
        children: [
            { path: '', component: () => import('./pages/scopes/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.SCOPES),
        ],
    },

    {
        path: '/sessions',
        component: () => import('./pages/sessions/index.vue'),
        meta: auth([PermissionName.SESSION_READ]),
        children: [
            { path: '', component: () => import('./pages/sessions/index/index.vue') },
        ],
    },
    {
        path: '/sessions/:id',
        component: () => import('./pages/sessions/[id].vue'),
        meta: auth([PermissionName.SESSION_READ]),
        children: [
            { path: '', component: () => import('./pages/sessions/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.SESSIONS),
        ],
    },

    {
        path: '/trust-anchors',
        component: () => import('./pages/trust-anchors/index.vue'),
        meta: auth(crud('key')),
        children: [
            { path: '', component: () => import('./pages/trust-anchors/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/trust-anchors/index/add.vue'),
                meta: auth([PermissionName.KEY_CREATE]),
            },
        ],
    },
    {
        path: '/trust-anchors/:id',
        component: () => import('./pages/trust-anchors/[id].vue'),
        meta: auth([PermissionName.KEY_UPDATE]),
    },

    {
        path: '/users',
        component: () => import('./pages/users/index.vue'),
        meta: auth(crud('user')),
        children: [
            { path: '', component: () => import('./pages/users/index/index.vue') },
            {
                path: 'add',
                component: () => import('./pages/users/index/add.vue'),
                meta: auth([PermissionName.USER_CREATE]),
            },
        ],
    },
    {
        path: '/users/:id',
        component: () => import('./pages/users/[id].vue'),
        meta: auth([
            PermissionName.USER_UPDATE,
            PermissionName.USER_ROLE_CREATE,
            PermissionName.USER_ROLE_UPDATE,
            PermissionName.USER_ROLE_DELETE,
        ]),
        children: [
            { path: '', component: () => import('./pages/users/[id]/index.vue') },
            ...recordTabRoutes(AdminSectionName.USERS),
        ],
    },

    // deep links that match nothing land on the start page
    {
        path: '/:pathMatch(.*)*',
        redirect: '/',
    },
];

export function createAdminConsoleRouter(basePath: string) : Router {
    return createRouter({
        // The base path is the mount point (default /console/admin): route paths
        // above are relative to it, so the app works embedded under a
        // publicUrl sub-path and on a standalone host alike.
        history: createWebHistory(basePath),
        routes,
    });
}
