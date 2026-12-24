/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import {
    adminSections,
    buildAdminSectionURL,
    buildAdminSectionURLs,
    defineAdminSection,
    findAdminSection,
    normalizeAdminBase,
    omitAdminSections,
    pickAdminSections,
} from '../../src/sections/index.ts';

describe('sections', () => {
    it('lists the thirteen built-in sections in sidebar order', () => {
        expect(adminSections.map((s) => s.name)).toEqual([
            'realms',
            'clients',
            'scopes',
            'identity-providers',
            'keys',
            'trust-anchors',
            'users',
            'paths',
            'roles',
            'policies',
            'permissions',
            'sessions',
            'events',
        ]);
    });

    it('picks and omits without reordering', () => {
        expect(pickAdminSections(adminSections, ['roles', 'users']).map((s) => s.name)).toEqual(['users', 'roles']);
        expect(omitAdminSections(adminSections, ['keys']).some((s) => s.name === 'keys')).toBe(false);
        expect(pickAdminSections(adminSections, ['nope'])).toEqual([]);
    });

    it.each([[undefined, ''], ['', ''], ['/', ''], ['admin', '/admin'], ['/admin/', '/admin'], ['/a/b/', '/a/b']])(
        'normalizes base %s to %s',
        (input, expected) => {
            expect(normalizeAdminBase(input)).toBe(expected);
        },
    );

    it('builds section urls under a base', () => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(buildAdminSectionURLs('', users)).toEqual({ overviewUrl: '/users', addUrl: '/users/add' });
        expect(buildAdminSectionURLs('/admin', users)).toEqual({ overviewUrl: '/admin/users', addUrl: '/admin/users/add' });
        expect(buildAdminSectionURL('/admin', users, 'abc', 'access')).toBe('/admin/users/abc/access');
    });

    it.each(['/admin/', 'admin'])('normalizes the base "%s" of a section url', (base) => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(buildAdminSectionURL(base, users, 'abc')).toBe('/admin/users/abc');
    });

    it('refuses a path with a slash and an empty name', () => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(() => defineAdminSection({ ...users, path: 'a/b' })).toThrow();
        expect(() => defineAdminSection({ ...users, name: '' })).toThrow();
    });

    it('refuses an empty path', () => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(() => defineAdminSection({ ...users, path: '' })).toThrow();
    });

    it('refuses a view on an unknown tab and accepts it on a tab of the section', () => {
        const users = findAdminSection(adminSections, 'users')!;
        const views = [{
            ...users.views![0]!,
            key: 'invoices',
            tab: 'billing',
        }];

        expect(() => defineAdminSection({ ...users, views })).toThrow('unknown tab "billing"');
        expect(() => defineAdminSection({
            ...users,
            views,
            tabs: [{ key: 'billing', label: 'Billing' }],
        })).not.toThrow();
    });

    it.each(['access', 'overview', 'a/b'])('refuses the tab key %s', (key) => {
        const users = findAdminSection(adminSections, 'users')!;

        expect(() => defineAdminSection({ ...users, tabs: [{ key, label: 'Tab' }] })).toThrow();
    });
});
