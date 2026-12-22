/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { useRecordLink } from '../../src/composables/record-link.ts';
import { adminSections, pickAdminSections } from '../../src/sections/index.ts';
import { mountWithAdminContext } from '../utils/index.ts';
import type { MountWithAdminContextOptions } from '../utils/index.ts';

async function createLink(options: MountWithAdminContextOptions) {
    let link : ReturnType<typeof useRecordLink> | undefined;

    await mountWithAdminContext(defineComponent({
        setup() {
            link = useRecordLink(['users', 'roles']);

            return () => h('div');
        },
    }), options);

    return link!;
}

describe('src/composables/record-link', () => {
    it('links a record under the base', async () => {
        const link = await createLink({ base: '/admin', routes: [{ path: '/admin/users/:id', component: {} }] });

        expect(link('users', 'u1')).toBe('/admin/users/u1');
    });

    it('answers undefined for an unmounted section', async () => {
        const link = await createLink({
            sections: pickAdminSections(adminSections, ['users']),
            routes: [{ path: '/users/:id', component: {} }],
        });

        expect(link('roles', 'r1')).toBeUndefined();
        expect(link('users', 'u1')).toBe('/users/u1');
    });

    it('answers undefined when the record route requires a permission the session lacks', async () => {
        const link = await createLink({
            base: '/admin',
            routes: [
                {
                    path: '/admin/users/:id',
                    component: {},
                    meta: { requirePermissions: ['user_update'] },
                },
                { path: '/admin/roles/:id', component: {} },
            ],
        });

        expect(link('users', 'u1')).toBeUndefined();
        expect(link('roles', 'r1')).toBe('/admin/roles/r1');
    });
});
