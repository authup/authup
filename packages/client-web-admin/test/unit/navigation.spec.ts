/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionName } from '@authup/core-kit';
import { describe, expect, it } from 'vitest';
import {
    AdminRouteMetaKey,
    adminSections,
    buildAdminNavigation,
    findAdminSection,
    pickAdminSections,
} from '../../src/index.ts';

describe('admin navigation', () => {
    it('builds one link per section under the base with the section\'s permissions', () => {
        const sections = pickAdminSections(adminSections, ['users', 'sessions']);
        const users = findAdminSection(sections, 'users')!;

        const items = buildAdminNavigation({ sections, base: 'admin/' });

        expect(items.map((item) => item.url)).toEqual(['/admin/users', '/admin/sessions']);
        expect(items[0]).toEqual({
            name: 'users',
            type: 'link',
            url: '/admin/users',
            icon: users.icon,
            meta: {
                [AdminRouteMetaKey.REQUIRED_LOGGED_IN]: true,
                [AdminRouteMetaKey.REQUIRED_PERMISSIONS]: users.permissions,
                i18n: users.label,
            },
        });
        expect(items[1]!.meta![AdminRouteMetaKey.REQUIRED_PERMISSIONS]).toEqual([PermissionName.SESSION_READ]);
    });

    it('names a section labelled with plain text by that text', () => {
        const [users] = pickAdminSections(adminSections, ['users']);
        const [item] = buildAdminNavigation({ sections: [{ ...users!, label: 'People' }] });

        expect(item!.name).toBe('People');
        expect(item!.meta).not.toHaveProperty('i18n');
    });

    it('mounts at the root without a base', () => {
        const items = buildAdminNavigation({ sections: pickAdminSections(adminSections, ['roles']) });

        expect(items.map((item) => item.url)).toEqual(['/roles']);
    });
});
