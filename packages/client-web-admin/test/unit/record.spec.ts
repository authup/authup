/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { AdminRecordNamed } from '../../src/composables/types.ts';
import { buildRecordHeading, replaceRecordKeyWithId } from '../../src/composables/record.ts';

const ID = '4f0f6f2c-4a0b-4f4a-9a3f-4b7d4b4a1f11';

const localizeName = (entity: AdminRecordNamed) => (entity.name === 'client_create' && entity.builtIn ?
    'Create clients' :
    entity.name || '');

describe('buildRecordHeading', () => {
    it('should lead with the localized name and push the raw name into the sub title', () => {
        expect(buildRecordHeading({
            id: ID,
            name: 'client_create',
            builtIn: true,
        }, localizeName)).toEqual({
            label: 'Create clients',
            subTitle: 'client_create',
        });
    });

    it('should fall through to the id for a name without a label', () => {
        expect(buildRecordHeading({ id: ID, name: 'reports_export' }, localizeName)).toEqual({
            label: 'reports_export',
            subTitle: ID,
        });
    });

    it('should keep the display name ahead of the localized name', () => {
        expect(buildRecordHeading({
            id: ID,
            name: 'client_create',
            displayName: 'Onboard apps',
            builtIn: true,
        }, localizeName)).toEqual({
            label: 'Onboard apps',
            subTitle: 'client_create',
        });
    });
});

describe('replaceRecordKeyWithId', () => {
    it.each(['', '/admin'])('replaces the key of the record route under the base "%s"', async (base) => {
        const router = createRouter({
            history: createMemoryHistory(),
            routes: [{
                path: `${base}/users/:id`,
                component: {},
                children: [{ path: 'access', component: {} }],
            }],
        });

        await router.push(`${base}/users/users/access?page=2`);

        await replaceRecordKeyWithId(router, router.currentRoute.value, ID);

        expect(router.currentRoute.value.fullPath).toBe(`${base}/users/${ID}/access?page=2`);
    });

    it.each([':id()', ':id([^/]+)'])('replaces the key when the route declares %s', async (param) => {
        const router = createRouter({
            history: createMemoryHistory(),
            routes: [{ path: `/admin/users/${param}/access`, component: {} }],
        });

        await router.push('/admin/users/users/access?page=2');

        await replaceRecordKeyWithId(router, router.currentRoute.value, ID);

        expect(router.currentRoute.value.fullPath).toBe(`/admin/users/${ID}/access?page=2`);
    });
});
