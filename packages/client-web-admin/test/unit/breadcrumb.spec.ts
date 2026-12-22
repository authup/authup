/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { BreadcrumbItem } from '@vuecs/navigation';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import type { ComputedRef } from 'vue';
import type { SectionBreadcrumbOptions } from '../../src/composables/types.ts';
import { buildEntityBreadcrumb, usePathAncestors, useSectionBreadcrumb } from '../../src/composables/breadcrumb.ts';
import { adminSections, pickAdminSections } from '../../src/sections/index.ts';
import { mountWithAdminContext } from '../utils/index.ts';
import type { MountWithAdminContextOptions } from '../utils/index.ts';

const PATH_ID = '4f0f6f2c-4a0b-4f4a-9a3f-4b7d4b4a1f11';

const base : BreadcrumbItem[] = [
    {
        label: 'Home',
        to: '/',
        icon: 'fa6-solid:house',
    },
    {
        label: 'Users',
        to: '/users',
        icon: 'fa6-solid:user',
    },
];

async function renderBreadcrumb(
    section: string,
    options: SectionBreadcrumbOptions,
    mountOptions: MountWithAdminContextOptions,
) : Promise<BreadcrumbItem[]> {
    let items : ComputedRef<BreadcrumbItem[]> | undefined;

    await mountWithAdminContext(defineComponent({
        setup() {
            items = useSectionBreadcrumb(section, options);

            return () => h('div');
        },
    }), mountOptions);

    return items!.value;
}

describe('src/composables/breadcrumb -> useSectionBreadcrumb', () => {
    it('roots the trail at Home', async () => {
        const items = await renderBreadcrumb('roles', {}, { path: '/roles' });

        expect(items.map((i) => i.to)).toEqual(['/', '/roles']);
        expect(items[0]).toMatchObject({ icon: 'fa6-solid:house' });
    });

    it('prefixes the section and add crumbs with the base', async () => {
        const items = await renderBreadcrumb('roles', { add: true }, { base: '/admin', path: '/admin/roles/add' });

        expect(items.map((i) => i.to)).toEqual(['/admin', '/admin/roles', undefined]);
    });

    it('uses the host breadcrumb root when one is given', async () => {
        const items = await renderBreadcrumb('roles', {}, {
            base: '/admin',
            path: '/admin/roles',
            breadcrumbRoot: {
                label: 'Admin',
                url: '/admin',
                icon: 'fa6-solid:gear',
            },
        });

        expect(items[0]).toMatchObject({
            label: 'Admin',
            to: '/admin',
            icon: 'fa6-solid:gear',
        });
    });
});

describe('src/composables/breadcrumb', () => {
    it('should place the folder ancestors between the section and the record', () => {
        const items = buildEntityBreadcrumb({
            base,
            ancestors: [
                { label: 'sales', url: '/paths?path=sales' },
                { label: 'berlin', url: `/paths/${PATH_ID}` },
            ],
            entity: { label: 'alice', url: '/users/1' },
        });

        expect(items.map((item) => item.label)).toEqual([
            'Home',
            'Users',
            'sales',
            'berlin',
            'alice',
        ]);
        expect(items.map((item) => item.to)).toEqual([
            '/',
            '/users',
            '/paths?path=sales',
            `/paths/${PATH_ID}`,
            '/users/1',
        ]);
    });

    it('should leave the trail unchanged without ancestors', () => {
        const items = buildEntityBreadcrumb({
            base,
            entity: { label: 'alice', url: '/users/1' },
        });

        expect(items).toEqual([
            ...base,
            { label: 'alice', to: '/users/1' },
        ]);
    });

    it('should link the tab crumb and name the open view after it', () => {
        const items = buildEntityBreadcrumb({
            base,
            entity: { label: 'alice', url: '/users/1' },
            path: '/users/1/access/roles',
            tabs: [
                { name: 'Overview', url: '/users/1' },
                { name: 'Access', url: '/users/1/access' },
            ],
            view: { label: 'Roles', url: '/users/1/access/roles' },
        });

        expect(items.slice(-2)).toEqual([
            { label: 'Access', to: '/users/1/access' },
            { label: 'Roles' },
        ]);
    });

    it('should keep the tab crumb last without an open view', () => {
        const items = buildEntityBreadcrumb({
            base,
            entity: { label: 'alice', url: '/users/1' },
            path: '/users/1/access',
            tabs: [
                { name: 'Overview', url: '/users/1' },
                { name: 'Access', url: '/users/1/access' },
            ],
        });

        expect(items.at(-1)).toEqual({ label: 'Access' });
    });

    it('should keep the tab crumb last', () => {
        const items = buildEntityBreadcrumb({
            base,
            ancestors: [{ label: 'sales', url: '/paths?path=sales' }],
            entity: { label: 'alice', url: '/users/1' },
            path: '/users/1/roles',
            tabs: [
                {
                    name: '',
                    icon: 'fa6-solid:arrow-left',
                    url: '/users',
                },
                {
                    name: 'Roles',
                    icon: 'fa6-solid:user-group',
                    url: '/users/1/roles',
                },
            ],
        });

        expect(items.map((item) => item.label)).toEqual([
            'Home',
            'Users',
            'sales',
            'alice',
            'Roles',
        ]);
    });
});

async function createPathAncestors(options: MountWithAdminContextOptions = {}) {
    let build : ReturnType<typeof usePathAncestors> | undefined;

    await mountWithAdminContext(defineComponent({
        setup() {
            build = usePathAncestors();

            return () => h('div');
        },
    }), options);

    return build!;
}

describe('src/composables/breadcrumb -> usePathAncestors', () => {
    it('should link every segment but the leaf to the scoped collection', async () => {
        const buildPathAncestors = await createPathAncestors();

        expect(buildPathAncestors({ id: PATH_ID, path: 'sales/berlin' })).toEqual([
            { label: 'sales', url: '/paths?path=sales' },
            { label: 'berlin', url: `/paths/${PATH_ID}` },
        ]);
    });

    it('should link a root folder to its own record', async () => {
        const buildPathAncestors = await createPathAncestors();

        expect(buildPathAncestors({ id: PATH_ID, path: 'sales' })).toEqual([
            { label: 'sales', url: `/paths/${PATH_ID}` },
        ]);
    });

    it('should encode the separator of a nested prefix', async () => {
        const buildPathAncestors = await createPathAncestors();

        const items = buildPathAncestors({ id: PATH_ID, path: 'sales/berlin/west' });

        expect(items.map((item) => item.url)).toEqual([
            '/paths?path=sales',
            '/paths?path=sales%2Fberlin',
            `/paths/${PATH_ID}`,
        ]);
    });

    it('should yield no ancestors for a record without a folder', async () => {
        const buildPathAncestors = await createPathAncestors();

        expect(buildPathAncestors(null)).toEqual([]);
        expect(buildPathAncestors(undefined)).toEqual([]);
    });

    it('prefixes path ancestors with the base', async () => {
        const buildPathAncestors = await createPathAncestors({ base: '/admin' });

        expect(buildPathAncestors({ id: PATH_ID, path: 'sales/berlin' }).map((item) => item.url)).toEqual([
            '/admin/paths?path=sales',
            `/admin/paths/${PATH_ID}`,
        ]);
    });

    it('drops the urls when the paths section is not mounted', async () => {
        const buildPathAncestors = await createPathAncestors({ sections: pickAdminSections(adminSections, ['users']) });
        const ancestors = buildPathAncestors({ id: PATH_ID, path: 'sales/berlin' });

        expect(ancestors.map((item) => item.label)).toEqual(['sales', 'berlin']);
        expect(ancestors.map((item) => item.url)).toEqual([undefined, undefined]);

        const items = buildEntityBreadcrumb({
            base: [],
            ancestors,
            entity: { label: 'alice', url: '/users/1' },
        });

        expect(items).toStrictEqual([
            { label: 'sales' },
            { label: 'berlin' },
            { label: 'alice', to: '/users/1' },
        ]);
    });
});
