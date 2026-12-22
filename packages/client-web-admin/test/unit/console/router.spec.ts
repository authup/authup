/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import type { RouteRecordRaw } from 'vue-router';
import { describe, expect, it } from 'vitest';
import { AdminRouteMetaKey, AdminRouteName } from '../../../src/route/constants.ts';
import { routes } from '../../utils/console.ts';

function walk(records: RouteRecordRaw[], prefix = '') : { path: string, permissions: string[] }[] {
    return records.flatMap((record) => {
        const path = record.path.startsWith('/') ? record.path : `${prefix}/${record.path}`;
        const permissions = (record.meta?.[AdminRouteMetaKey.REQUIRED_PERMISSIONS] ?? []) as string[];

        return [
            { path: path.replace(/\/$/, '') || '/', permissions },
            ...walk(record.children ?? [], path),
        ];
    });
}

/** What a visitor of the table can observe, one entry per record, children included. */
function describeRoutes(records: RouteRecordRaw[], prefix = '') : Record<string, unknown>[] {
    return records.flatMap((record) => {
        const path = record.path.startsWith('/') ? record.path : `${prefix}/${record.path}`;
        const {
            requirePermissions,
            requireLoggedIn,
            requireLoggedOut,
            layout,
        } = record.meta ?? {};

        return [
            {
                path: path.replace(/\/$/, '') || '/',
                ...(record.name ? { name: record.name } : {}),
                ...(requirePermissions ? { requirePermissions } : {}),
                ...(requireLoggedIn ? { requireLoggedIn } : {}),
                ...(requireLoggedOut ? { requireLoggedOut } : {}),
                ...(layout ? { layout } : {}),
                redirect: !!record.redirect,
            },
            ...describeRoutes(record.children ?? [], path),
        ];
    });
}

describe('src/router', () => {
    // The table builds the CRUD families from strings; a typo would compile
    // and silently gate a section on a permission nobody holds.
    it('should gate routes on real permission names only', () => {
        const known = new Set<string>(Object.values(PermissionName));
        const gated = walk(routes).filter((entry) => entry.permissions.length > 0);

        expect(gated.length).toBeGreaterThan(20);

        for (const entry of gated) {
            for (const permission of entry.permissions) {
                expect(known.has(permission), `${entry.path}: ${permission}`).toBe(true);
            }
        }
    });

    it('should keep every section behind a login', () => {
        const top = routes.filter((record) => record.path !== '/login' &&
            record.path !== '/logout' &&
            !record.path.startsWith('/:'));

        for (const record of top) {
            expect(record.meta?.[AdminRouteMetaKey.REQUIRED_LOGGED_IN], record.path).toBe(true);
        }
    });

    // The guard exempts the route by this name; without it, the guard would
    // consume the sign-in test's `?code=` as a login code.
    it('should name the callback of the client sign-in test', () => {
        const record = routes.find((entry) => entry.path === '/clients/test/callback');

        expect(record?.name).toBe(AdminRouteName.CLIENT_TEST_CALLBACK);
        expect(record?.meta?.[AdminRouteMetaKey.IGNORE_AUTHORIZATION_CODE]).toBe(true);
    });

    it('should keep the route table', () => {
        const table = describeRoutes(routes)
            .sort((a, b) => Number(`${a.path}` > `${b.path}`) - Number(`${a.path}` < `${b.path}`));

        expect(table).toMatchInlineSnapshot(`
          [
            {
              "path": "/",
              "redirect": false,
              "requireLoggedIn": true,
            },
            {
              "path": "/:pathMatch(.*)*",
              "redirect": true,
            },
            {
              "path": "/clients",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "client_read",
                "client_update",
                "client_delete",
                "client_create",
              ],
            },
            {
              "path": "/clients",
              "redirect": false,
            },
            {
              "path": "/clients/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "client_update",
              ],
            },
            {
              "path": "/clients/:id",
              "redirect": false,
            },
            {
              "path": "/clients/:id/access",
              "redirect": false,
            },
            {
              "path": "/clients/:id/access",
              "redirect": false,
            },
            {
              "path": "/clients/:id/access/permissions",
              "redirect": false,
            },
            {
              "path": "/clients/:id/access/roles",
              "redirect": false,
            },
            {
              "path": "/clients/:id/access/scopes",
              "redirect": false,
            },
            {
              "path": "/clients/:id/activity",
              "redirect": false,
            },
            {
              "path": "/clients/:id/activity",
              "redirect": false,
            },
            {
              "path": "/clients/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/clients/:id/authorization",
              "redirect": true,
            },
            {
              "path": "/clients/:id/certificate-identities",
              "redirect": true,
            },
            {
              "path": "/clients/:id/events",
              "redirect": true,
            },
            {
              "path": "/clients/:id/permissions",
              "redirect": true,
            },
            {
              "path": "/clients/:id/roles",
              "redirect": true,
            },
            {
              "path": "/clients/:id/scopes",
              "redirect": true,
            },
            {
              "path": "/clients/:id/security",
              "redirect": false,
            },
            {
              "path": "/clients/:id/security",
              "redirect": false,
            },
            {
              "path": "/clients/:id/security/authorization",
              "redirect": false,
            },
            {
              "path": "/clients/:id/security/certificate-identities",
              "redirect": false,
            },
            {
              "path": "/clients/:id/security/sessions",
              "redirect": false,
            },
            {
              "path": "/clients/:id/security/token-exchange-capabilities",
              "redirect": false,
            },
            {
              "path": "/clients/:id/security/url",
              "redirect": true,
            },
            {
              "path": "/clients/:id/sessions",
              "redirect": true,
            },
            {
              "path": "/clients/:id/token-exchange-capabilities",
              "redirect": true,
            },
            {
              "path": "/clients/:id/url",
              "redirect": true,
            },
            {
              "path": "/clients/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "client_create",
              ],
            },
            {
              "name": "authup-admin:client-test-callback",
              "path": "/clients/test/callback",
              "redirect": false,
              "requireLoggedIn": true,
            },
            {
              "path": "/events",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "event_read",
              ],
            },
            {
              "path": "/events",
              "redirect": false,
            },
            {
              "path": "/events/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "event_read",
              ],
            },
            {
              "path": "/events/:id",
              "redirect": false,
            },
            {
              "path": "/identity-providers",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "identity_provider_read",
                "identity_provider_update",
                "identity_provider_delete",
                "identity_provider_create",
              ],
            },
            {
              "path": "/identity-providers",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "identity_provider_update",
              ],
            },
            {
              "path": "/identity-providers/:id",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/access",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/access",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/access/roles",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/activity",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/activity",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/identity-providers/:id/events",
              "redirect": true,
            },
            {
              "path": "/identity-providers/:id/roles",
              "redirect": true,
            },
            {
              "path": "/identity-providers/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "identity_provider_create",
              ],
            },
            {
              "path": "/keys",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "key_read",
                "key_update",
                "key_delete",
                "key_create",
              ],
            },
            {
              "path": "/keys",
              "redirect": false,
            },
            {
              "path": "/keys/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "key_update",
              ],
            },
            {
              "path": "/keys/:id",
              "redirect": false,
            },
            {
              "path": "/keys/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "key_create",
              ],
            },
            {
              "layout": "auth",
              "path": "/login",
              "redirect": false,
              "requireLoggedOut": true,
            },
            {
              "layout": "auth",
              "path": "/login/callback",
              "redirect": false,
              "requireLoggedIn": true,
            },
            {
              "layout": "auth",
              "path": "/logout",
              "redirect": false,
            },
            {
              "path": "/paths",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "path_read",
                "path_update",
                "path_delete",
                "path_create",
              ],
            },
            {
              "path": "/paths",
              "redirect": false,
            },
            {
              "path": "/paths/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "path_update",
              ],
            },
            {
              "path": "/paths/:id",
              "redirect": false,
            },
            {
              "path": "/paths/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "path_create",
              ],
            },
            {
              "path": "/permissions",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "permission_read",
                "permission_update",
                "permission_delete",
                "permission_create",
              ],
            },
            {
              "path": "/permissions",
              "redirect": false,
            },
            {
              "path": "/permissions/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "permission_update",
              ],
            },
            {
              "path": "/permissions/:id",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/access",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/access",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/access/clients",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/access/policies",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/access/roles",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/access/users",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/activity",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/activity",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/permissions/:id/clients",
              "redirect": true,
            },
            {
              "path": "/permissions/:id/events",
              "redirect": true,
            },
            {
              "path": "/permissions/:id/policies",
              "redirect": true,
            },
            {
              "path": "/permissions/:id/roles",
              "redirect": true,
            },
            {
              "path": "/permissions/:id/users",
              "redirect": true,
            },
            {
              "path": "/permissions/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "permission_create",
              ],
            },
            {
              "path": "/policies",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "permission_read",
                "permission_update",
                "permission_delete",
                "permission_create",
              ],
            },
            {
              "path": "/policies",
              "redirect": false,
            },
            {
              "path": "/policies/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "permission_update",
              ],
            },
            {
              "path": "/policies/:id",
              "redirect": false,
            },
            {
              "path": "/policies/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "permission_create",
              ],
            },
            {
              "path": "/realms",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "realm_read",
                "realm_update",
                "realm_delete",
                "realm_create",
              ],
            },
            {
              "path": "/realms",
              "redirect": false,
            },
            {
              "path": "/realms/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "realm_update",
              ],
            },
            {
              "path": "/realms/:id",
              "redirect": false,
            },
            {
              "path": "/realms/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "realm_create",
              ],
            },
            {
              "path": "/roles",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "role_read",
                "role_update",
                "role_delete",
                "role_create",
              ],
            },
            {
              "path": "/roles",
              "redirect": false,
            },
            {
              "path": "/roles/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "role_update",
                "user_role_create",
                "user_role_update",
                "user_role_delete",
              ],
            },
            {
              "path": "/roles/:id",
              "redirect": false,
            },
            {
              "path": "/roles/:id/access",
              "redirect": false,
            },
            {
              "path": "/roles/:id/access",
              "redirect": false,
            },
            {
              "path": "/roles/:id/access/clients",
              "redirect": false,
            },
            {
              "path": "/roles/:id/access/permissions",
              "redirect": false,
            },
            {
              "path": "/roles/:id/access/users",
              "redirect": false,
            },
            {
              "path": "/roles/:id/activity",
              "redirect": false,
            },
            {
              "path": "/roles/:id/activity",
              "redirect": false,
            },
            {
              "path": "/roles/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/roles/:id/clients",
              "redirect": true,
            },
            {
              "path": "/roles/:id/events",
              "redirect": true,
            },
            {
              "path": "/roles/:id/permissions",
              "redirect": true,
            },
            {
              "path": "/roles/:id/users",
              "redirect": true,
            },
            {
              "path": "/roles/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "role_create",
              ],
            },
            {
              "path": "/scopes",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "scope_read",
                "scope_update",
                "scope_delete",
                "scope_create",
              ],
            },
            {
              "path": "/scopes",
              "redirect": false,
            },
            {
              "path": "/scopes/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "scope_update",
              ],
            },
            {
              "path": "/scopes/:id",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/access",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/access",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/access/clients",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/activity",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/activity",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/scopes/:id/clients",
              "redirect": true,
            },
            {
              "path": "/scopes/:id/events",
              "redirect": true,
            },
            {
              "path": "/scopes/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "scope_create",
              ],
            },
            {
              "path": "/sessions",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "session_read",
              ],
            },
            {
              "path": "/sessions",
              "redirect": false,
            },
            {
              "path": "/sessions/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "session_read",
              ],
            },
            {
              "path": "/sessions/:id",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/activity",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/activity",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/events",
              "redirect": true,
            },
            {
              "path": "/sessions/:id/security",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/security",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/security/tokens",
              "redirect": false,
            },
            {
              "path": "/sessions/:id/tokens",
              "redirect": true,
            },
            {
              "path": "/settings/:path(.*)*",
              "redirect": false,
              "requireLoggedIn": true,
            },
            {
              "path": "/trust-anchors",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "key_read",
                "key_update",
                "key_delete",
                "key_create",
              ],
            },
            {
              "path": "/trust-anchors",
              "redirect": false,
            },
            {
              "path": "/trust-anchors/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "key_update",
              ],
            },
            {
              "path": "/trust-anchors/:id",
              "redirect": false,
            },
            {
              "path": "/trust-anchors/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "key_create",
              ],
            },
            {
              "path": "/users",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "user_read",
                "user_update",
                "user_delete",
                "user_create",
              ],
            },
            {
              "path": "/users",
              "redirect": false,
            },
            {
              "path": "/users/:id",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "user_update",
                "user_role_create",
                "user_role_update",
                "user_role_delete",
              ],
            },
            {
              "path": "/users/:id",
              "redirect": false,
            },
            {
              "path": "/users/:id/access",
              "redirect": false,
            },
            {
              "path": "/users/:id/access",
              "redirect": false,
            },
            {
              "path": "/users/:id/access/permissions",
              "redirect": false,
            },
            {
              "path": "/users/:id/access/roles",
              "redirect": false,
            },
            {
              "path": "/users/:id/activity",
              "redirect": false,
            },
            {
              "path": "/users/:id/activity",
              "redirect": false,
            },
            {
              "path": "/users/:id/activity/events",
              "redirect": false,
            },
            {
              "path": "/users/:id/authenticators",
              "redirect": true,
            },
            {
              "path": "/users/:id/events",
              "redirect": true,
            },
            {
              "path": "/users/:id/identity-provider-accounts",
              "redirect": true,
            },
            {
              "path": "/users/:id/permissions",
              "redirect": true,
            },
            {
              "path": "/users/:id/roles",
              "redirect": true,
            },
            {
              "path": "/users/:id/security",
              "redirect": false,
            },
            {
              "path": "/users/:id/security",
              "redirect": false,
            },
            {
              "path": "/users/:id/security/authenticators",
              "redirect": false,
            },
            {
              "path": "/users/:id/security/identity-provider-accounts",
              "redirect": false,
            },
            {
              "path": "/users/:id/security/sessions",
              "redirect": false,
            },
            {
              "path": "/users/:id/sessions",
              "redirect": true,
            },
            {
              "path": "/users/add",
              "redirect": false,
              "requireLoggedIn": true,
              "requirePermissions": [
                "user_create",
              ],
            },
          ]
        `);
    });
});
