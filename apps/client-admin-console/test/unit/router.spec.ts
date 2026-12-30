/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import type { RouteRecordRaw } from 'vue-router';
import { describe, expect, it } from 'vitest';
import { AdminRouteMetaKey, AdminRouteName, adminSections } from '@authup/client-web-admin';
import { LayoutSideDefaultNavigation } from '../../src/config/layout/contants.ts';
import { routes } from '../../src/router.ts';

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

    it('should link every section from the sidebar', () => {
        const urls = LayoutSideDefaultNavigation.map((item) => item.url);

        expect(urls).toEqual(expect.arrayContaining(adminSections.map((section) => `/${section.path}`)));
    });

    // The guard exempts the route by this name; without it, the guard would
    // consume the sign-in test's `?code=` as a login code.
    it('should name the callback of the client sign-in test', () => {
        const record = routes.find((entry) => entry.path === '/clients/test/callback');

        expect(record?.name).toBe(AdminRouteName.CLIENT_TEST_CALLBACK);
        expect(record?.meta?.[AdminRouteMetaKey.IGNORE_AUTHORIZATION_CODE]).toBe(true);
    });

    it('should render the sign-in pages in the auth layout and the login for anonymous visitors only', () => {
        const metaOf = (path: string) => routes.find((entry) => entry.path === path)?.meta;

        expect(metaOf('/login')).toEqual({ [AdminRouteMetaKey.REQUIRED_LOGGED_OUT]: true, layout: 'auth' });
        expect(metaOf('/login/callback')).toEqual({ [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true, layout: 'auth' });
        // open to an expired session too, whose sign-out it has to finish
        expect(metaOf('/logout')).toEqual({ layout: 'auth' });
    });
});
