/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { PermissionName } from '@authup/core-kit';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountPage, warmRecordViews } from '../utils/index.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const CLIENT_ID = '9c3fbd85-6e41-4f50-8da2-41516f7e8d93';
const GRANTED_ID = '6f0c8a52-3b1e-4c2d-9a7f-1e2d3c4b5a60';
const DENIED_ID = '7a1d9b63-4c2f-4d3e-8b80-2f3e4d5c6b71';

const EMPTY = () => ({
    data: [],
    meta: {
        total: 0,
        limit: 10,
        offset: 0,
    },
});

function allow(names: string[] | 'all') {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];
        const denied = names !== 'all' && requested.every((name) => !names.includes(name as string));

        if (denied) {
            throw new Error('denied');
        }
    });
}

async function mountPermissions(path = `/users/${USER_ID}/access/permissions`, total = 2) {
    const mounted = await mountPage(path, {
        [`GET /users/${USER_ID}`]: () => ({ data: { id: USER_ID, name: 'alice' }, meta: {} }),
        [`GET /clients/${CLIENT_ID}`]: () => ({ data: { id: CLIENT_ID, name: 'portal' }, meta: {} }),
        'GET /permissions': () => ({
            data: [
                { id: GRANTED_ID, name: 'user_read' },
                { id: DENIED_ID, name: 'custom_write' },
            ],
            meta: {
                total,
                limit: 20,
                offset: 0,
            },
        }),
        [`POST /permissions/${GRANTED_ID}/check`]: () => ({ status: 'success' }),
        [`POST /permissions/${DENIED_ID}/check`]: () => ({
            status: 'error',
            data: { message: 'The policy realm_match denied the evaluation.' },
        }),
        '*': EMPTY,
    });

    await flushPromises();

    return mounted;
}

async function openCheck(wrapper: Awaited<ReturnType<typeof mountPermissions>>['wrapper']) {
    await vi.waitFor(() => expect(wrapper.find('[data-check-open]').exists()).toBe(true), { timeout: 10_000 });
    await wrapper.find('[data-check-open]').trigger('click');
    await flushPromises();
    await flushPromises();
}

function option(id: string) {
    return document.querySelector<HTMLElement>(`[data-check-option="${CSS.escape(id)}"]`);
}

function rowIcon(id: string) {
    return option(id)?.querySelector<HTMLElement>('[data-check-icon]') ?? null;
}

function checkBodies(requests: FakeRequest[], id: string) {
    return requests
        .filter((request) => request.method === 'POST' && request.url.startsWith(`permissions/${id}/check`))
        .map((request) => request.body);
}

describe('permission check dialog', () => {
    beforeAll(warmRecordViews, 30_000);

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('should check a permission for the user the record shows', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        option(GRANTED_ID)!.click();
        await flushPromises();

        await vi.waitFor(() => expect(rowIcon(GRANTED_ID)?.getAttribute('data-check-icon')).toEqual('granted'), { timeout: 10_000 });
        expect(rowIcon(GRANTED_ID)!.getAttribute('aria-label')).toEqual('Granted');
        expect(rowIcon(DENIED_ID)).toBeNull();
        expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([{ identity: { type: 'user', id: USER_ID } }]);

        wrapper.unmount();
    });

    it('should mark a denied check', async () => {
        allow('all');

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(DENIED_ID)).not.toBeNull(), { timeout: 10_000 });

        option(DENIED_ID)!.click();
        await flushPromises();

        await vi.waitFor(() => expect(rowIcon(DENIED_ID)?.getAttribute('data-check-icon')).toEqual('denied'), { timeout: 10_000 });
        expect(rowIcon(DENIED_ID)!.getAttribute('aria-label')).toEqual('Denied');

        wrapper.unmount();
    });

    it('should keep the result of every checked row', async () => {
        allow('all');

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        option(GRANTED_ID)!.click();
        await flushPromises();
        option(DENIED_ID)!.click();
        await flushPromises();

        await vi.waitFor(() => expect(rowIcon(DENIED_ID)).not.toBeNull(), { timeout: 10_000 });
        expect(rowIcon(GRANTED_ID)?.getAttribute('data-check-icon')).toEqual('granted');

        wrapper.unmount();
    });

    it('should check for the client the record shows', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions(`/clients/${CLIENT_ID}/access/permissions`);

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        option(GRANTED_ID)!.click();
        await flushPromises();

        await vi.waitFor(() => expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([{ identity: { type: 'client', id: CLIENT_ID } }]), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should page the permissions when the list is longer than one page', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions(`/users/${USER_ID}/access/permissions`, 45);

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        const page = Array.from(document.querySelectorAll<HTMLElement>('[data-check-pagination] button'))
            .find((element) => element.textContent?.trim() === '2');

        expect(page).toBeDefined();

        page!.click();
        await flushPromises();
        await flushPromises();

        const reads = httpClient.requests
            .filter((request) => request.method === 'GET' && new URL(request.url, 'http://localhost').pathname === '/permissions')
            .map((request) => new URL(request.url, 'http://localhost').searchParams.get('page[offset]'));

        expect(reads.at(-1)).toEqual('20');

        wrapper.unmount();
    });

    it('should hide the check button without PERMISSION_CHECK', async () => {
        allow([PermissionName.USER_PERMISSION_READ, PermissionName.USER_PERMISSION_CREATE, PermissionName.USER_UPDATE]);

        const { wrapper } = await mountPermissions();

        await vi.waitFor(() => expect(wrapper.find('[data-assign-open]').exists()).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-check-open]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should offer no check on a junction that is not an identity\'s permissions', async () => {
        allow('all');

        const { wrapper } = await mountPermissions(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(wrapper.find('[data-assign-open]').exists()).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-check-open]').exists()).toBe(false);

        wrapper.unmount();
    });
});
