/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionName } from '@authup/core-kit';
import { AdminRouteMetaKey } from '../route/constants.ts';
import type { RouteRecordRaw, Router } from 'vue-router';
import { createRouter, createWebHistory } from 'vue-router';
import type { IAdmin } from '../admin/types.ts';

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

/**
 * The route table: the console's own shell pages, then the pages of every
 * mounted section. A page of the host comes before both.
 * Every page is a lazy import, so each keeps its own chunk.
 */
/** The first path segments of the console's own pages. */
const RESERVED_PATHS = ['login', 'logout', 'settings'];

export function buildAdminConsoleRoutes(admin: IAdmin, own: readonly RouteRecordRaw[] = []) : RouteRecordRaw[] {
    const reserved = admin.sections.find((section) => RESERVED_PATHS.includes(section.path));

    if (reserved) {
        throw new Error(`The path ${reserved.path} of the admin section ${reserved.name} is taken by the console.`);
    }

    return [
    // of two records with one path, vue-router takes the first
        ...own,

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

        ...admin.routes,

        // deep links that match nothing land on the start page
        {
            path: '/:pathMatch(.*)*',
            redirect: '/',
        },
    ];
}

export function createAdminConsoleRouter(basePath: string, routes: RouteRecordRaw[]) : Router {
    return createRouter({
        // The base path is the mount point (default /console/admin): route paths
        // above are relative to it, so the app works embedded under a
        // publicUrl sub-path and on a standalone host alike.
        history: createWebHistory(basePath),
        routes,
    });
}
