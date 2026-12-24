/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import { VCBreadcrumb } from '@vuecs/navigation';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountAdminPage } from './page.ts';
import type { SectionPagesFixture } from './types.ts';

const RECORD_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';

const WAIT = { timeout: 10_000 };

/** Grant every permission but the denied one. */
function allowAllBut(denied?: string) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const onlyDenied = requested.every((name) => name === denied);

        if (onlyDenied) {
            throw new Error('denied');
        }
    });
}

/** The pages `buildAdminRoutes` mounts for a section, under a base. */
export function describeSectionPages(fixture: SectionPagesFixture) {
    const {
        section,
        label,
        createPermission,
        form,
        picker,
        recordMeta = {},
    } = fixture;

    const listPath = `/admin/${section}`;
    const recordPath = `${listPath}/${RECORD_ID}`;

    const record = {
        id: RECORD_ID,
        name: 'alpha',
        displayName: 'Alpha Record',
        type: 'identity',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const handlers : FakeHandlerMap = {
        [`GET /${section}`]: () => ({
            data: [record],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
        [`GET /${section}/${RECORD_ID}`]: () => ({ data: record, meta: recordMeta }),
        '*': () => ({ data: [], meta: { total: 0 } }),
    };

    const mountPage = (path: string, overrides: FakeHandlerMap = {}) => mountAdminPage(path, {
        base: '/admin',
        breadcrumbRoot: { label: 'Admin', url: '/' },
        handlers: { ...handlers, ...overrides },
    });

    describe(`${section} pages`, () => {
        afterEach(() => {
            vi.restoreAllMocks();
            document.body.innerHTML = '';
        });

        it(`mounts the ${section} list under a base`, async () => {
            allowAllBut();

            const { wrapper } = await mountPage(listPath);
            const hrefs = () => wrapper.findAll('a').map((el) => el.attributes('href'));
            const add = () => wrapper.find(`a[href="${listPath}/add"]`);

            await vi.waitFor(() => expect(hrefs()).toEqual(expect.arrayContaining([
                `${listPath}/add`,
                recordPath,
            ])), WAIT);
            await vi.waitFor(() => expect(add().attributes('aria-disabled')).toBeUndefined(), WAIT);
            expect(wrapper.find('h1').text()).toContain(label);
            expect(hrefs().filter((href) => href?.startsWith(`/${section}`))).toEqual([]);

            wrapper.unmount();
        });

        it('disables adding without the create permission', async () => {
            allowAllBut(createPermission);

            const { wrapper } = await mountPage(listPath);

            // the button starts disabled; the row link appears once a held permission is granted
            await vi.waitFor(() => expect(wrapper.find(`a[href="${recordPath}"]`).exists()).toBe(true), WAIT);
            expect(wrapper.find(`a[href="${listPath}/add"]`).attributes('aria-disabled')).toEqual('true');

            wrapper.unmount();
        });

        it('opens a record', async () => {
            allowAllBut();

            const { wrapper } = await mountPage(recordPath);

            await vi.waitFor(() => expect(wrapper.find('h1').text()).toContain('Alpha Record'), WAIT);
            await vi.waitFor(() => expect(wrapper.findComponent(VCBreadcrumb).props()).toMatchObject({
                items: [
                    { label: 'Admin', to: '/' },
                    { label, to: listPath },
                    { label: 'Alpha Record', to: recordPath },
                ],
            }), WAIT);
            expect(wrapper.findAll('a').map((el) => el.attributes('href'))).toContain(recordPath);

            wrapper.unmount();
        });

        it('lands on the list under the base when the record cannot be loaded', async () => {
            allowAllBut();

            const { wrapper, router } = await mountPage(recordPath, {
                [`GET /${section}/${RECORD_ID}`]: () => {
                    throw new Error('not found');
                },
            });

            await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(listPath), WAIT);

            wrapper.unmount();
        });

        it('opens a created record under the base', async () => {
            allowAllBut();

            const { wrapper, router } = await mountPage(`${listPath}/add`);

            if (picker) {
                await vi.waitFor(() => expect(wrapper.findComponent(picker).exists()).toBe(true), WAIT);
                wrapper.findComponent(picker).vm.$emit('pick', record.type);
            }

            await vi.waitFor(() => expect(wrapper.findComponent(form).exists()).toBe(true), WAIT);
            wrapper.findComponent(form).vm.$emit('created', record);

            await vi.waitFor(() => expect(router.currentRoute.value.path).toEqual(recordPath), WAIT);

            wrapper.unmount();
        });
    });
}
