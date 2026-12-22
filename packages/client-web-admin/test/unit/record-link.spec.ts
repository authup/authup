/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h } from 'vue';
import { useRecordLink, useRecordURL } from '../../src/composables/record-link.ts';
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
    afterEach(() => {
        vi.restoreAllMocks();
    });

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

    it('links a record route that names or restricts its param differently', async () => {
        const link = await createLink({
            routes: [
                { path: '/users/:userId', component: {} },
                { path: '/roles/:id(\\d+)', component: {} },
            ],
        });

        expect(link('users', 'u1')).toBe('/users/u1');
        expect(link('roles', '42')).toBe('/roles/42');
        expect(link('roles', 'r1')).toBeUndefined();
    });

    it('builds record urls for a mounted page only', async () => {
        let urls : ReturnType<typeof useRecordURL>[] = [];

        await mountWithAdminContext(defineComponent({
            setup() {
                urls = [useRecordURL('users'), useRecordURL('roles')];

                return () => h('div');
            },
        }), { base: '/admin', routes: [{ path: '/admin/users/:id', component: {} }] });

        expect(urls[0]?.('u1')).toBe('/admin/users/u1');
        expect(urls[1]?.('r1')).toBeUndefined();
    });

    it('answers undefined for a mounted section without a record route', async () => {
        const link = await createLink({
            routes: [
                { path: '/roles/:id()', component: {} },
                { path: '/:id(.*)*', component: {} },
            ],
        });

        expect(link('users', 'u1')).toBeUndefined();
        expect(link('roles', 'r1')).toBe('/roles/r1');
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

    it('links a gated record when the session holds the permission', async () => {
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
            const requested : string[] = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

            if (!requested.includes('user_update')) {
                throw new Error('denied');
            }
        });

        const link = await createLink({
            base: '/admin',
            routes: [
                {
                    path: '/admin/users/:id',
                    component: {},
                    meta: { requirePermissions: ['user_update'] },
                },
                {
                    path: '/admin/roles/:id',
                    component: {},
                    meta: { requirePermissions: ['role_update'] },
                },
            ],
        });

        expect(link('users', 'u1')).toBe('/admin/users/u1');
        expect(link('roles', 'r1')).toBeUndefined();
    });
});
