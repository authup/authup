/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import type { IAdmin } from '../../src/index.ts';
import {
    adminSections,
    buildAdminNavigation,
    buildAdminRoutes,
    defineAdmin,
    injectAdmin,
    pickAdminSections,
} from '../../src/index.ts';

function createProbe(onAdmin: (admin: IAdmin) => void = () => {}) {
    return defineComponent({
        setup() {
            onAdmin(injectAdmin());

            return () => h('div');
        },
    });
}

describe('admin definition', () => {
    it('throws a named error when it is not installed', () => {
        // Vue warns about the missing injection before the error is thrown.
        expect(() => mount(createProbe(), { global: { config: { warnHandler: () => {} } } }))
            .toThrow('The admin definition has not been installed.');
    });

    it('serves every app it is installed on', () => {
        const admin = defineAdmin({ sections: adminSections });
        const injected : IAdmin[] = [];
        const probe = createProbe((value) => {
            injected.push(value);
        });

        mount(probe, { global: { plugins: [admin] } });
        mount(probe, { global: { plugins: [admin] } });

        expect(injected).toHaveLength(2);
        expect(injected.every((value) => value === admin)).toBe(true);
    });

    it('resolves urls, routes and navigation under one base', () => {
        const sections = pickAdminSections(adminSections, ['users']);
        const meta = { layout: 'admin' };
        const admin = defineAdmin({
            sections,
            base: 'admin/',
            meta,
        });

        expect(admin.base).toBe('/admin');
        expect(admin.buildSectionURLs('users')).toEqual({ overviewUrl: '/admin/users', addUrl: '/admin/users/add' });
        expect(admin.buildRecordURL('users', 'u1', 'access')).toBe('/admin/users/u1/access');
        expect(admin.routes.map((route) => [route.path, route.meta])).toEqual(
            buildAdminRoutes({
                sections,
                base: '/admin',
                meta,
            }).map((route) => [route.path, route.meta]),
        );
        expect(admin.navigation).toEqual(buildAdminNavigation({ sections, base: '/admin' }));
    });

    it('keeps its navigation when a host changes the items it read', () => {
        const admin = defineAdmin({ sections: pickAdminSections(adminSections, ['users']) });

        const [item] = admin.navigation;
        const permissions = [...item!.meta!.requirePermissions!];

        item!.url = '/changed';
        item!.meta!.requirePermissions!.push('other');

        expect(admin.navigation[0]!.url).toBe('/users');
        expect(admin.navigation[0]!.meta!.requirePermissions).toEqual(permissions);
    });

    it('refuses an invalid section that no one validated before', () => {
        const [users] = pickAdminSections(adminSections, ['users']);
        const [view] = users!.views!;

        expect(() => defineAdmin({ sections: [{ ...users!, views: [{ ...view!, tab: 'acess' }] }] }))
            .toThrow('unknown tab "acess"');
    });

    it('keeps two definitions apart', () => {
        const a = defineAdmin({ sections: adminSections, base: '/a' });
        const b = defineAdmin({ sections: a.sections });

        expect(a.buildSectionURLs('users').overviewUrl).toBe('/a/users');
        expect(b.buildSectionURLs('users').overviewUrl).toBe('/users');
    });

    it('answers undefined for a record of an unmounted section and throws for its section urls', () => {
        const admin = defineAdmin({ sections: pickAdminSections(adminSections, ['users']) });

        expect(admin.findSection('roles')).toBeUndefined();
        expect(admin.buildRecordURL('roles', 'r1')).toBeUndefined();
        expect(() => admin.buildSectionURLs('roles')).toThrow('The admin section roles is not mounted.');
    });
});
