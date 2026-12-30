/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import {
    AdminRouteMetaKey,
    AdminRouteName,
    adminSections,
    buildAdminRoutes,
    buildRecordTabRoutes,
    defineAdminSection,
    findAdminSection,
    pickAdminSections,
} from '../../src/index.ts';
import type { RecordView } from '../../src/index.ts';
import { flatten, routerOf } from '../utils/index.ts';

describe('admin routes', () => {
    it('builds the users routes at the root', () => {
        const paths = flatten(buildAdminRoutes({ sections: pickAdminSections(adminSections, ['users']) })).map((r) => r.path);

        expect(paths).toEqual(expect.arrayContaining([
            '/users',
            '/users/add',
            '/users/:id',
            '/users/:id/access',
            '/users/:id/access/roles',
        ]));
    });

    it('prefixes every path and redirect target with the base', async () => {
        const router = routerOf(buildAdminRoutes({ sections: pickAdminSections(adminSections, ['users']), base: '/admin' }));

        await router.push('/admin/users/u1/access?view=roles');
        expect(router.currentRoute.value.path).toBe('/admin/users/u1/access/roles');

        // a retired per-view path
        await router.push('/admin/users/u1/roles');
        expect(router.currentRoute.value.path).toBe('/admin/users/u1/access/roles');
    });

    it('keeps the query of a redirected link, without the view it named', async () => {
        const router = routerOf(buildAdminRoutes({ sections: pickAdminSections(adminSections, ['users']) }));

        await router.push('/users/u1/access?view=roles&page=2');
        expect(router.currentRoute.value.query).toEqual({ page: '2' });

        await router.push('/users/u1/sessions?page=2');
        expect(router.currentRoute.value.fullPath).toBe('/users/u1/security/sessions?page=2');
    });

    it.each(['events', 'sessions'])('%s has no add route', (name) => {
        const paths = flatten(buildAdminRoutes({ sections: pickAdminSections(adminSections, [name]) })).map((r) => r.path);

        expect(paths).toContain(`/${name}`);
        expect(paths).toContain(`/${name}/:id`);
        expect(paths).not.toContain(`/${name}/add`);
    });

    it('mounts a record without an overview as a single page', () => {
        const events = findAdminSection(adminSections, 'events')!;
        const [, record] = buildAdminRoutes({ sections: [{ ...events, pages: { ...events.pages!, overview: undefined } }] });

        expect(record.path).toBe('/events/:id');
        expect(record.children).toEqual([]);
    });

    it('gates each page with its own permissions and merges the host meta', () => {
        const routes = flatten(buildAdminRoutes({
            sections: pickAdminSections(adminSections, ['users']),
            meta: { navigationId: 'admin' },
        }));
        const add = routes.find((r) => r.path === '/users/add')!;

        expect(add.meta).toMatchObject({
            requireLoggedIn: true,
            requirePermissions: ['user_create'],
            navigationId: 'admin',
        });
    });

    it.each(adminSections)('gates every page of $name on the permissions of its entity', (section) => {
        const routes = flatten(buildAdminRoutes({ sections: [section] }));
        const gateOf = (suffix: string) => routes
            .find((route) => route.path === `/${section.path}${suffix}`)
            ?.meta?.[AdminRouteMetaKey.REQUIRED_PERMISSIONS] as string[] | undefined;

        const collection = gateOf('') ?? [];
        const create = collection.filter((name) => name.endsWith('_create'));

        expect(collection.length).toBeGreaterThan(0);
        expect(gateOf('/add') ?? []).toEqual(create);
        expect(gateOf('/:id')).toContain(create[0]?.replace('_create', '_update') ?? collection[0]);
        // the sidebar shows an entry to whoever may open its collection
        expect(section.permissions).toEqual(expect.arrayContaining(collection));
    });

    it('names no permission gate for a page without permissions', () => {
        const users = findAdminSection(adminSections, 'users')!;
        const [collection] = buildAdminRoutes({
            sections: [defineAdminSection({
                ...users,
                pages: { ...users.pages!, collection: { ...users.pages!.collection, permissions: [] } },
            })],
        });

        expect(collection.meta).toEqual({ requireLoggedIn: true });
    });

    it('emits nothing for a section without pages and no route for a removed view', () => {
        const users = findAdminSection(adminSections, 'users')!;
        const trimmed = defineAdminSection({ ...users, views: users.views!.filter((v) => v.key !== 'authenticators') });
        const paths = flatten(buildAdminRoutes({
            sections: [
                trimmed,
                defineAdminSection({
                    ...users,
                    name: 'x',
                    path: 'x',
                    pages: undefined,
                }),
            ],
        })).map((r) => r.path);

        expect(paths).not.toContain('/users/:id/security/authenticators');
        expect(paths.some((p) => p.startsWith('/x'))).toBe(false);
    });

    it('emits the extra routes of a section without pages', () => {
        const users = findAdminSection(adminSections, 'users')!;
        const routes = buildAdminRoutes({
            sections: [defineAdminSection({
                ...users,
                pages: undefined,
                routes: ({
                    base,
                    section,
                    meta,
                }) => [{
                    path: `${base}/${section.path}/import`,
                    component: {},
                    meta: meta(),
                }],
            })],
            base: '/admin',
        });

        expect(routes.map((route) => route.path)).toEqual(['/admin/users/import']);
        expect(routes[0].meta).toEqual({ requireLoggedIn: true });
    });

    it('refuses two sections with the same name or path', () => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(() => buildAdminRoutes({ sections: [users, { ...users, path: 'people' }] })).toThrow(/name users/);
        expect(() => buildAdminRoutes({ sections: [users, { ...users, name: 'people' }] })).toThrow(/path users/);
    });

    it.each([
        [undefined, ''],
        ['admin/', '/admin'],
    ])('builds the record tab routes for the base %s', async (base, prefix) => {
        const router = routerOf([{
            path: `${prefix}/users/:id`,
            component: {},
            children: buildRecordTabRoutes({ section: findAdminSection(adminSections, 'users')!, base }),
        }]);

        await router.push(`${prefix}/users/u1/roles`);
        expect(router.currentRoute.value.path).toBe(`${prefix}/users/u1/access/roles`);
    });

    it('adds the extra routes of a section with the base and the merged meta', () => {
        const users = findAdminSection(adminSections, 'users')!;
        const routes = buildAdminRoutes({
            sections: [defineAdminSection({
                ...users,
                routes: ({
                    base,
                    section,
                    meta,
                }) => [{
                    path: `${base}/${section.path}/import`,
                    component: {},
                    meta: meta(['user_create']),
                }],
            })],
            base: 'admin/',
            meta: { navigationId: 'admin' },
        });

        expect(routes.find((route) => route.path === '/admin/users/import')?.meta).toEqual({
            requireLoggedIn: true,
            requirePermissions: ['user_create'],
            navigationId: 'admin',
        });
    });

    it('registers the callback route of the clients section by name under the base', async () => {
        const routes = buildAdminRoutes({
            sections: adminSections,
            base: '/admin',
            meta: { navigationId: 'admin' },
        });
        const paths = routes.map((route) => route.path);
        const index = paths.indexOf('/admin/clients/test/callback');

        expect(routes[index]).toMatchObject({
            name: AdminRouteName.CLIENT_TEST_CALLBACK,
            meta: { requireLoggedIn: true, navigationId: 'admin' },
        });
        expect(routes[index].meta).not.toHaveProperty('requirePermissions');
        expect(index).toBeGreaterThan(paths.indexOf('/admin/clients'));
        expect(index).toBeLessThan(paths.indexOf('/admin/clients/:id'));

        const resolved = routerOf(routes).resolve('/admin/clients/test/callback');

        expect(resolved.name).toBe(AdminRouteName.CLIENT_TEST_CALLBACK);
        expect(resolved.params).toEqual({});
    });

    it('refuses an overview page without a record page', () => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(() => defineAdminSection({ ...users, pages: { ...users.pages!, record: undefined } })).toThrow();
    });

    it.each(['a/b', 'A', ''])('refuses the view key "%s", which is not a url segment', (key) => {
        const users = findAdminSection(adminSections, 'users')!;
        const view = users.views![0];

        expect(() => defineAdminSection({ ...users, views: [{ ...view, key }] })).toThrow();
        expect(() => defineAdminSection({ ...users, views: [{ ...view, aliases: [key] }] })).toThrow();
    });

    it('refuses a view key or alias another view of the section uses', () => {
        const users = findAdminSection(adminSections, 'users')!;
        const [first, second] = users.views!;
        const define = (...views: RecordView[]) => () => defineAdminSection({ ...users, views });

        expect(define(first, { ...second, key: first.key })).toThrow(/"roles"/);
        expect(define(first, { ...second, aliases: [first.key] })).toThrow(/"roles"/);
        expect(define({ ...first, aliases: ['old'] }, { ...second, key: 'old' })).toThrow(/"old"/);
        expect(define({ ...first, aliases: ['old'] }, { ...second, aliases: ['old'] })).toThrow(/"old"/);
        expect(define(first, second)).not.toThrow();
    });

    it.each(['access', 'security', 'activity'])('refuses the tab name "%s" as a view key or alias', (key) => {
        const users = findAdminSection(adminSections, 'users')!;
        const [view] = users.views!;

        expect(() => defineAdminSection({ ...users, views: [{ ...view, key }] })).toThrow(/tab/);
        expect(() => defineAdminSection({ ...users, views: [{ ...view, aliases: [key] }] })).toThrow(/tab/);
    });
});
