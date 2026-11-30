/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import { AIdentityProviderRoleAssignment } from '@authup/client-web-kit';
import type { FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { mountPage, warmRecordViews } from '../utils/index.ts';

const show = vi.hoisted(() => vi.fn());

vi.mock('../../src/composables/toast.ts', () => ({ useToast: () => ({ show }) }));

const confirmDialog = vi.hoisted(() => vi.fn(async (_options: Record<string, unknown>) => true));

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useAlertDialog: () => confirmDialog,
}));

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const ROLE_ASSIGNED = '5c1f0d1e-0a3b-4f6e-8d2c-1b2a3c4d5e6f';
const ROLE_OTHER = '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b';
const JUNCTION_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const ACCESS_URL = `/users/${USER_ID}/access`;

function allow() {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf')
        .mockImplementation(async (_ctx: PermissionEvaluationContext) => undefined);
}

type Handlers = {
    create?: (request: FakeRequest) => unknown,
    remove?: (request: FakeRequest) => unknown,
    rolesTotal?: number,
};

async function mountAccess(path: string = ACCESS_URL, handlers: Handlers = {}) {
    const mounted = await mountPage(path, {
        [`GET /users/${USER_ID}`]: () => ({
            data: {
                id: USER_ID,
                name: 'alice',
                displayName: 'Alice',
            },
            meta: {},
        }),
        'GET /user-roles': () => ({
            data: [{
                id: JUNCTION_ID,
                userId: USER_ID,
                roleId: ROLE_ASSIGNED,
                role: { id: ROLE_ASSIGNED, name: 'admin-role' },
                createdAt: '2026-01-01T00:00:00.000Z',
            }],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
        'GET /roles': () => ({
            data: [
                { id: ROLE_ASSIGNED, name: 'admin-role' },
                { id: ROLE_OTHER, name: 'editor-role' },
            ],
            meta: {
                total: handlers.rolesTotal ?? 2,
                limit: 20,
                offset: 0,
            },
        }),
        'POST /user-roles': handlers.create ?? ((request: FakeRequest) => ({
            data: { ...(request.body as Record<string, unknown>), id: 'new-id' },
            meta: {},
        })),
        [`DELETE /user-roles/${JUNCTION_ID}`]: handlers.remove ?? (() => ({ data: { id: JUNCTION_ID }, meta: {} })),
        '*': () => ({
            data: [],
            meta: {
                total: 0,
                limit: 10,
                offset: 0,
            },
        }),
    });

    await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
    await flushPromises();

    return mounted;
}

type Mounted = Awaited<ReturnType<typeof mountAccess>>;

function junctionReads(mounted: Mounted) {
    return mounted.httpClient.requests
        .filter((request) => request.method === 'GET' &&
            new URL(request.url, 'http://localhost').pathname === '/user-roles')
        .map((request) => new URL(request.url, 'http://localhost').searchParams);
}

describe('assigned-only junction view (/users/:id/access)', () => {
    beforeAll(warmRecordViews, 30_000);

    beforeEach(() => {
        show.mockClear();
        confirmDialog.mockClear();
        allow();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should list the assigned roles through the junction, sorted by the role name', async () => {
        const mounted = await mountAccess();
        const first = junctionReads(mounted)[0];

        expect(first.get('filter')).toEqual(`eq(userId,'${USER_ID}')`);
        expect(first.get('include')).toEqual('role');
        expect(first.get('sort')).toEqual('role.name');
        expect(mounted.wrapper.find('table').text()).toContain('admin-role');
        expect(mounted.httpClient.requests.some((request) => request.url.startsWith('/roles'))).toBe(false);

        mounted.wrapper.unmount();
    });

    it('should filter by the role name from the rail search', async () => {
        const mounted = await mountAccess(`${ACCESS_URL}?roleQ=adm`);
        const last = junctionReads(mounted).at(-1)!;

        expect(last.get('filter')).toContain("contains(role.name,'adm')");
        expect(last.get('filter')).toContain(`eq(userId,'${USER_ID}')`);

        mounted.wrapper.unmount();
    });

    it('should sort by createdAt from the column head', async () => {
        const mounted = await mountAccess();

        const head = mounted.wrapper.findAll('th').find((th) => th.text().includes('Created'))!;
        const control = head.find('button');

        await (control.exists() ? control : head).trigger('click');
        await flushPromises();
        await flushPromises();

        expect(mounted.router.currentRoute.value.query.sort).toEqual('createdAt');
        expect(junctionReads(mounted).at(-1)!.get('sort')).toEqual('createdAt');

        mounted.wrapper.unmount();
    });

    it('should offer every role in the Assign dialog with the assigned one disabled', async () => {
        const mounted = await mountAccess();

        await mounted.wrapper.find('[data-assign-open]').trigger('click');
        await flushPromises();
        await flushPromises();

        const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('[data-assign-option]'));

        expect(boxes).toHaveLength(2);
        expect(boxes.find((box) => box.value === ROLE_ASSIGNED)!.disabled).toBe(true);
        expect(boxes.find((box) => box.value === ROLE_OTHER)!.disabled).toBe(false);

        mounted.wrapper.unmount();
    });

    it('should create the junction on confirm and reload the list', async () => {
        const mounted = await mountAccess();

        await mounted.wrapper.find('[data-assign-open]').trigger('click');
        await flushPromises();
        await flushPromises();

        const box = document.querySelector<HTMLInputElement>(`[data-assign-option][value="${CSS.escape(ROLE_OTHER)}"]`)!;

        box.click();
        await flushPromises();

        const reads = junctionReads(mounted).length;

        document.querySelector<HTMLButtonElement>('[data-assign-confirm]')!.click();
        await flushPromises();
        await flushPromises();

        const posts = mounted.httpClient.requests.filter((request) => request.method === 'POST');

        expect(posts).toHaveLength(1);
        expect(posts[0].body).toEqual({ userId: USER_ID, roleId: ROLE_OTHER });
        expect(junctionReads(mounted).length).toBeGreaterThan(reads);

        mounted.wrapper.unmount();
    });

    it('should show an error toast when the assignment is refused', async () => {
        const mounted = await mountAccess(ACCESS_URL, {
            create: () => {
                throw new Error('The user role already exists.');
            },
        });

        await mounted.wrapper.find('[data-assign-open]').trigger('click');
        await flushPromises();
        await flushPromises();

        document.querySelector<HTMLInputElement>(`[data-assign-option][value="${CSS.escape(ROLE_OTHER)}"]`)!.click();
        await flushPromises();
        document.querySelector<HTMLButtonElement>('[data-assign-confirm]')!.click();
        await flushPromises();
        await flushPromises();

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning' })));

        mounted.wrapper.unmount();
    });

    it('should delete the junction row on remove', async () => {
        const mounted = await mountAccess();

        await mounted.wrapper.find('table button[aria-label="Remove"]').trigger('click');
        await flushPromises();
        await flushPromises();

        const deletes = mounted.httpClient.requests.filter((request) => request.method === 'DELETE');

        expect(deletes.map((request) => request.url)).toEqual([`user-roles/${JUNCTION_ID}`]);
        expect(confirmDialog).toHaveBeenCalledWith(expect.objectContaining({
            title: 'Remove assignment "admin-role"?',
            confirmLabel: 'Remove',
        }));

        mounted.wrapper.unmount();
    });

    it('should show an error toast when the removal is refused', async () => {
        const mounted = await mountAccess(ACCESS_URL, {
            remove: () => {
                throw new Error('forbidden');
            },
        });

        await mounted.wrapper.find('table button[aria-label="Remove"]').trigger('click');

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning' })));
        expect(mounted.wrapper.find('table').text()).toContain('admin-role');

        mounted.wrapper.unmount();
    });

    it('should hint at the page limit when the target list is longer', async () => {
        const mounted = await mountAccess(ACCESS_URL, { rolesTotal: 45 });

        await mounted.wrapper.find('[data-assign-open]').trigger('click');
        await flushPromises();
        await flushPromises();

        expect(document.querySelector('[data-assign-limit]')?.textContent).toContain('first 20');

        mounted.wrapper.unmount();
    });
});

const RECORD_ID = '2a7d9c1b-3e4f-4a5b-8c6d-7e8f9a0b1c2d';
const POLICY_ID = '6d5c4b3a-2f1e-4d0c-9b8a-7f6e5d4c3b2a';

function collection(data: Record<string, unknown>[]) {
    return {
        data,
        meta: {
            total: data.length,
            limit: 20,
            offset: 0,
        },
    };
}

describe('access views with their own semantics', () => {
    beforeAll(warmRecordViews, 30_000);

    beforeEach(() => {
        allow();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should offer the root policies only when assigning to a permission', async () => {
        const mounted = await mountPage(`/permissions/${RECORD_ID}/access?view=policies`, {
            [`GET /permissions/${RECORD_ID}`]: () => ({ data: { id: RECORD_ID, name: 'data_read' }, meta: {} }),
            'GET /policies': () => collection([{ id: POLICY_ID, name: 'group' }]),
            '*': () => collection([]),
        });

        await vi.waitFor(() => expect(mounted.wrapper.find('[data-assign-open]').exists()).toBe(true), { timeout: 10_000 });
        await mounted.wrapper.find('[data-assign-open]').trigger('click');

        const reads = () => mounted.httpClient.requests
            .filter((request) => request.method === 'GET' &&
                new URL(request.url, 'http://localhost').pathname === '/policies')
            .map((request) => new URL(request.url, 'http://localhost').searchParams.get('filter'));

        await vi.waitFor(() => expect(reads()).toHaveLength(1), { timeout: 10_000 });
        expect(reads()[0]).toContain('parentId');

        mounted.wrapper.unmount();
    });

    it('should edit the claim condition of an identity provider role mapping', async () => {
        const mounted = await mountPage(`/identity-providers/${RECORD_ID}/access`, {
            [`GET /identity-providers/${RECORD_ID}`]: () => ({
                data: {
                    id: RECORD_ID,
                    name: 'github',
                    protocol: 'oauth2',
                },
                meta: {},
            }),
            'GET /roles': () => collection([{ id: ROLE_ASSIGNED, name: 'admin-role' }]),
            '*': () => collection([]),
        });

        await vi.waitFor(() => expect(mounted.wrapper.findComponent(AIdentityProviderRoleAssignment).exists()).toBe(true), { timeout: 10_000 });

        const mapping = mounted.wrapper.findComponent(AIdentityProviderRoleAssignment);

        await mapping.find('button').trigger('click');
        await flushPromises();

        expect(mapping.findAll('input').length).toBeGreaterThanOrEqual(2);
        expect(mapping.text()).toContain('Name');
        expect(mapping.text()).toContain('Value');
        expect(mapping.text()).toContain('Regex');

        mounted.wrapper.unmount();
    });
});
