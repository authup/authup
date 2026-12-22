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
import { mountPage, warmRecordViews } from '../../utils/console.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const CLIENT_ID = '9c3fbd85-6e41-4f50-8da2-41516f7e8d93';
const GRANTED_ID = '6f0c8a52-3b1e-4c2d-9a7f-1e2d3c4b5a60';
const DENIED_ID = '7a1d9b63-4c2f-4d3e-8b80-2f3e4d5c6b71';
const MISSING_ID = '5e4d3c2b-1a09-4f8e-8d7c-6b5a49382716';
const OWNER_CLIENT_ID = '3f2e1d0c-9b8a-4c7d-8e6f-5a4b3c2d1e0f';
const REALM_ID = '2d4e6f80-1a3b-4c5d-8e7f-9a0b1c2d3e4f';

const toast = vi.hoisted(() => vi.fn());

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useToast: () => ({ add: toast }),
}));

let releaseCheck : (() => void) | undefined;
let holdChecks = false;
let failPageTwo = false;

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
    holdChecks = false;
    failPageTwo = false;
    releaseCheck = undefined;

    const mounted = await mountPage(path, {
        [`GET /users/${USER_ID}`]: () => ({
            data: {
                id: USER_ID,
                name: 'alice',
                realmId: REALM_ID,
            },
            meta: {},
        }),
        [`GET /clients/${CLIENT_ID}`]: () => ({
            data: {
                id: CLIENT_ID,
                name: 'portal',
                realmId: REALM_ID,
            },
            meta: {},
        }),
        'GET /permissions': (request: FakeRequest) => {
            const offset = new URL(request.url, 'http://localhost').searchParams.get('page[offset]');

            if (failPageTwo && offset === '20') {
                throw new Error('page two failed');
            }

            return {
                data: [
                    {
                        id: GRANTED_ID,
                        name: 'user_read',
                        clientId: OWNER_CLIENT_ID,
                    },
                    {
                        id: DENIED_ID,
                        name: 'custom_write',
                        realmId: null,
                    },
                    { id: MISSING_ID, name: 'gone_read' },
                ],
                meta: {
                    total,
                    limit: 20,
                    offset: Number(offset ?? 0),
                },
            };
        },
        'GET /clients': () => ({
            data: [{
                id: OWNER_CLIENT_ID,
                name: 'reports',
                displayName: 'Reports',
            }],
            meta: {
                total: 1,
                limit: 20,
                offset: 0,
            },
        }),
        [`POST /permissions/${GRANTED_ID}/check`]: () => {
            if (!holdChecks) {
                return { status: 'success' };
            }

            return new Promise((resolve) => {
                releaseCheck = () => resolve({ status: 'success' });
            });
        },
        [`POST /permissions/${DENIED_ID}/check`]: () => ({
            status: 'error',
            data: { code: 'permission_evaluation_failed', message: 'The evaluation of permission custom_write failed.' },
        }),
        [`POST /permissions/${MISSING_ID}/check`]: () => ({
            status: 'error',
            data: { code: 'entity_not_found', message: 'The entity was not found.' },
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

async function runCheck(id: string) {
    option(id)!.click();
    await flushPromises();

    document.querySelector<HTMLButtonElement>('[data-check-run]')!.click();
    await flushPromises();
}

async function typeInto(selector: string, value: string) {
    const element = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;

    element.value = value;
    element.dispatchEvent(new Event('input'));
    await flushPromises();
}

function permissionReads(requests: FakeRequest[]) {
    return requests
        .filter((request) => request.method === 'GET' && new URL(request.url, 'http://localhost').pathname === '/permissions')
        .map((request) => new URL(request.url, 'http://localhost').searchParams.get('filter') ?? '');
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

        await runCheck(GRANTED_ID);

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

        await runCheck(DENIED_ID);

        await vi.waitFor(() => expect(rowIcon(DENIED_ID)?.getAttribute('data-check-icon')).toEqual('denied'), { timeout: 10_000 });
        expect(rowIcon(DENIED_ID)!.getAttribute('aria-label')).toEqual('Denied');
        expect(option(DENIED_ID)!.textContent).toContain('The evaluation of permission custom_write failed.');

        wrapper.unmount();
    });

    it('should keep the result of every checked row', async () => {
        allow('all');

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        await runCheck(GRANTED_ID);
        await runCheck(DENIED_ID);

        await vi.waitFor(() => expect(rowIcon(DENIED_ID)).not.toBeNull(), { timeout: 10_000 });
        expect(rowIcon(GRANTED_ID)?.getAttribute('data-check-icon')).toEqual('granted');

        wrapper.unmount();
    });

    it('should check for the client the record shows', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions(`/clients/${CLIENT_ID}/access/permissions`);

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        await runCheck(GRANTED_ID);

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

    it('should report a check that could not be evaluated instead of marking it denied', async () => {
        allow('all');
        toast.mockClear();

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(MISSING_ID)).not.toBeNull(), { timeout: 10_000 });

        await runCheck(MISSING_ID);
        await flushPromises();

        expect(rowIcon(MISSING_ID)).toBeNull();
        expect(toast).toHaveBeenCalled();

        wrapper.unmount();
    });

    it('should name the owner of a client-owned permission', async () => {
        allow('all');

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);

        await vi.waitFor(() => expect(option(GRANTED_ID)?.textContent).toContain('Reports'), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should ignore a verdict that arrives after the dialog was reopened', async () => {
        allow('all');

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        holdChecks = true;
        await runCheck(GRANTED_ID);

        // close and reopen while the check is in flight
        Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
            .find((button) => button.textContent?.trim() === 'Close')!
            .click();
        await flushPromises();
        await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull(), { timeout: 10_000 });
        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        releaseCheck?.();
        await flushPromises();
        await flushPromises();

        expect(rowIcon(GRANTED_ID)).toBeNull();

        wrapper.unmount();
    });

    it('should stay on the current page when the next page fails to load', async () => {
        allow('all');

        const { wrapper } = await mountPermissions(`/users/${USER_ID}/access/permissions`, 45);

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        failPageTwo = true;

        const page = Array.from(document.querySelectorAll<HTMLElement>('[data-check-pagination] button'))
            .find((element) => element.textContent?.trim() === '2');

        page!.click();
        await flushPromises();
        await flushPromises();

        const current = document.querySelector<HTMLElement>('[data-check-pagination] [aria-current="page"]');

        expect(current?.textContent?.trim()).toEqual('1');

        wrapper.unmount();
    });

    it('should hide the check button without a permission read grant', async () => {
        allow([
            PermissionName.USER_PERMISSION_READ,
            PermissionName.USER_PERMISSION_CREATE,
            PermissionName.USER_UPDATE,
            PermissionName.PERMISSION_CHECK,
        ]);

        const { wrapper } = await mountPermissions();

        await vi.waitFor(() => expect(wrapper.findAll('button').some((button) => button.text() === 'Assign')).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-check-open]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should hide the check button without PERMISSION_CHECK', async () => {
        allow([PermissionName.USER_PERMISSION_READ, PermissionName.USER_PERMISSION_CREATE, PermissionName.USER_UPDATE]);

        const { wrapper } = await mountPermissions();

        await vi.waitFor(() => expect(wrapper.findAll('button').some((button) => button.text() === 'Assign')).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-check-open]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should offer no check on a junction that is not an identity\'s permissions', async () => {
        allow('all');

        const { wrapper } = await mountPermissions(`/users/${USER_ID}/access/roles`);

        await vi.waitFor(() => expect(wrapper.findAll('button').some((button) => button.text() === 'Assign')).toBe(true), { timeout: 10_000 });
        expect(wrapper.find('[data-check-open]').exists()).toBe(false);

        wrapper.unmount();
    });

    it('should select a permission without checking it', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        option(GRANTED_ID)!.click();
        await flushPromises();

        expect(option(GRANTED_ID)!.getAttribute('aria-pressed')).toEqual('true');
        expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([]);

        wrapper.unmount();
    });

    it('should list only the subject\'s realm and global permissions', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        const filter = permissionReads(httpClient.requests).at(-1) ?? '';

        expect(filter).toContain('realmId');
        expect(filter).toContain(REALM_ID);
        expect(filter).toContain('null');
        expect(filter).not.toContain('clientId');

        wrapper.unmount();
    });

    it('should also narrow a client to its own and unowned definitions', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions(`/clients/${CLIENT_ID}/access/permissions`);

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        const filter = permissionReads(httpClient.requests).at(-1) ?? '';

        expect(filter).toContain(REALM_ID);
        expect(filter).toContain('clientId');
        expect(filter).toContain(CLIENT_ID);

        wrapper.unmount();
    });

    it('should send typed policy data with the record\'s identity', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        await typeInto('[data-check-data-input]', JSON.stringify({
            identity: { type: 'user', id: 'x' },
            permissionBinding: { permission: { name: 'user_read' } },
            attributes: { a: 1 },
        }));
        await runCheck(GRANTED_ID);

        await vi.waitFor(() => expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([{
            attributes: { a: 1 },
            identity: { type: 'user', id: USER_ID },
        }]), { timeout: 10_000 });

        wrapper.unmount();
    });

    it('should drop the verdicts once the policy data changes', async () => {
        allow('all');

        const { wrapper } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        await typeInto('[data-check-data-input]', JSON.stringify({ attributes: { a: 1 } }));
        await runCheck(GRANTED_ID);
        await vi.waitFor(() => expect(rowIcon(GRANTED_ID)?.getAttribute('data-check-icon')).toEqual('granted'), { timeout: 10_000 });

        await typeInto('[data-check-data-input]', JSON.stringify({ attributes: { a: 2 } }));

        expect(rowIcon(GRANTED_ID)).toBeNull();

        wrapper.unmount();
    });

    it.each(['{nope', '[1]', '1', 'null'])('should block the check on policy data that is not a JSON object (%s)', async (text) => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        await typeInto('[data-check-data-input]', text);
        option(GRANTED_ID)!.click();
        await flushPromises();

        expect(document.querySelector('[data-check-data-error]')).not.toBeNull();

        const run = document.querySelector<HTMLButtonElement>('[data-check-run]')!;

        expect(run.disabled).toBe(true);
        run.click();
        await flushPromises();

        expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([]);

        wrapper.unmount();
    });

    it('should load once when reopened with a search term', async () => {
        allow('all');

        const { wrapper, httpClient } = await mountPermissions();

        await openCheck(wrapper);
        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull(), { timeout: 10_000 });

        await typeInto('[role="dialog"] input[type="search"]', 'read');
        await flushPromises();

        Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
            .find((button) => button.textContent?.trim() === 'Close')!
            .click();
        await flushPromises();
        await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull(), { timeout: 10_000 });

        const before = permissionReads(httpClient.requests).length;

        await openCheck(wrapper);
        await flushPromises();

        expect(permissionReads(httpClient.requests).length - before).toEqual(1);

        wrapper.unmount();
    });
});
