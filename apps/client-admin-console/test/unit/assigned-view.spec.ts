/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import {
    AIdentityProviderRoleAssignment,
    APermissionPolicyBindingButton,
} from '@authup/client-web-components';
import type * as ClientWebKit from '@authup/client-web-kit';
import type * as IlingoVue from '@ilingo/vue';
import { PermissionName } from '@authup/core-kit';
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

// While set, the kit's imperative translator never settles (the old async Remove title path).
const translatorHeld = vi.hoisted(() => ({ value: false }));

// While set, a reactive translation stays unresolved (empty), as on a first render.
const translationHeld = vi.hoisted(() => ({ value: false }));

vi.mock('@authup/client-web-kit', async (importOriginal) => {
    const original = await importOriginal<typeof ClientWebKit>();
    const { ref } = await import('vue');

    return {
        ...original,
        useTranslation: (...args: Parameters<typeof original.useTranslation>) => (translationHeld.value ?
            ref('') :
            original.useTranslation(...args)),
    };
});

vi.mock('@ilingo/vue', async (importOriginal) => {
    const original = await importOriginal<typeof IlingoVue>();

    return {
        ...original,
        useTranslate: (...input: Parameters<typeof original.useTranslate>) => {
            const translate = original.useTranslate(...input);

            return (...args: Parameters<typeof translate>) => (translatorHeld.value ?
                new Promise<string>(() => {
                    // never settles
                }) :
                translate(...args));
        },
    };
});

vi.mock('../../../../packages/client-web-admin/src/composables/toast.ts', () => ({ useToast: () => ({ show }) }));

const confirmDialog = vi.hoisted(() => vi.fn(async (_options: Record<string, unknown>) => true));

vi.mock('@vuecs/overlays', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useAlertDialog: () => confirmDialog,
}));

const mountedWrappers : { unmount: () => void }[] = [];

/** Unmount every page and drop what its dialogs teleported, so no spec sees another's DOM. */
function cleanup() {
    for (const wrapper of mountedWrappers.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
}

async function mountTracked(...args: Parameters<typeof mountPage>) {
    const mounted = await mountPage(...args);

    mountedWrappers.push(mounted.wrapper);

    return mounted;
}

afterEach(() => {
    cleanup();
    translatorHeld.value = false;
    translationHeld.value = false;
});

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
    targets?: (request: FakeRequest) => unknown,
    create?: (request: FakeRequest) => unknown,
    remove?: (request: FakeRequest) => unknown,
    rolesTotal?: number,
};

async function mountAccess(path: string = ACCESS_URL, handlers: Handlers = {}) {
    const mounted = await mountTracked(path, {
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
        'GET /roles': handlers.targets ?? (() => ({
            data: [
                { id: ROLE_ASSIGNED, name: 'admin-role' },
                { id: ROLE_OTHER, name: 'editor-role' },
            ],
            meta: {
                total: handlers.rolesTotal ?? 2,
                limit: 20,
                offset: 0,
            },
        })),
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

function buttonByText(root: ParentNode, matcher: (text: string) => boolean) {
    return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
        .find((button) => matcher(button.textContent?.trim() ?? ''));
}

/** The rows of the open assign dialog. */
function dialogRows() {
    return Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] tbody tr'));
}

/** The dialog row naming the candidate. */
function optionRow(text: string) {
    return dialogRows().find((element) => element.textContent?.includes(text));
}

/** The switch of the dialog row naming the candidate. */
function option(text: string) {
    return optionRow(text)!.querySelector<HTMLButtonElement>('[role="switch"]')!;
}

function submitButton() {
    return buttonByText(document, (text) => text.startsWith('Assign selected'));
}

function removeButton(mounted: Mounted) {
    return buttonByText(mounted.wrapper.find('table').element, (text) => text === 'Remove')!;
}

async function openAssign(mounted: Mounted) {
    await vi.waitFor(() => expect(buttonByText(mounted.wrapper.element, (text) => text === 'Assign')).toBeDefined(), { timeout: 10_000 });
    buttonByText(mounted.wrapper.element, (text) => text === 'Assign')!.click();
    await flushPromises();
    await flushPromises();
    await vi.waitFor(() => expect(dialogRows().length).toBeGreaterThan(0));
}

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
    });

    it('should filter by the role name from the search in the URL', async () => {
        const mounted = await mountAccess(`${ACCESS_URL}?roleQ=adm`);
        const last = junctionReads(mounted).at(-1)!;

        expect(last.get('filter')).toContain("contains(role.name,'adm')");
        expect(last.get('filter')).toContain(`eq(userId,'${USER_ID}')`);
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
    });

    it('should offer every role in the Assign dialog with the assigned one disabled', async () => {
        const mounted = await mountAccess();

        await openAssign(mounted);

        expect(dialogRows()).toHaveLength(2);
        expect(option('admin-role').disabled).toBe(true);
        expect(option('editor-role').disabled).toBe(false);
    });

    it('should select a target by clicking its text', async () => {
        const mounted = await mountAccess();

        await openAssign(mounted);

        optionRow('editor-role')!.querySelector('label')!.click();
        await flushPromises();

        expect(option('editor-role').getAttribute('aria-checked')).toEqual('true');
        expect(submitButton()!.disabled).toBe(false);
    });

    it('should create the junction on confirm and reload the list', async () => {
        const mounted = await mountAccess();

        await openAssign(mounted);

        option('editor-role').click();
        await flushPromises();

        const reads = junctionReads(mounted).length;

        submitButton()!.click();
        await flushPromises();
        await flushPromises();

        const posts = mounted.httpClient.requests.filter((request) => request.method === 'POST');

        expect(posts).toHaveLength(1);
        expect(posts[0].body).toEqual({ userId: USER_ID, roleId: ROLE_OTHER });
        await vi.waitFor(() => expect(junctionReads(mounted).length).toBeGreaterThan(reads));
    });

    it('should show an error toast when the assignment is refused', async () => {
        const mounted = await mountAccess(ACCESS_URL, {
            create: () => {
                throw new Error('The user role already exists.');
            },
        });

        await openAssign(mounted);

        option('editor-role').click();
        await flushPromises();
        submitButton()!.click();

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning' })));
    });

    it('should delete the junction row on remove', async () => {
        const mounted = await mountAccess();

        removeButton(mounted).click();
        await flushPromises();
        await flushPromises();

        const deletes = mounted.httpClient.requests.filter((request) => request.method === 'DELETE');

        expect(deletes.map((request) => request.url)).toEqual([`user-roles/${JUNCTION_ID}`]);
        expect(confirmDialog).toHaveBeenCalledWith(expect.objectContaining({
            title: 'Remove assignment "admin-role"?',
            confirmLabel: 'Remove',
        }));
    });

    it('should keep the row when the removal prompt is declined', async () => {
        confirmDialog.mockResolvedValueOnce(false);

        const mounted = await mountAccess();

        removeButton(mounted).click();
        await flushPromises();
        await flushPromises();

        expect(mounted.httpClient.requests.some((request) => request.method === 'DELETE')).toBe(false);
        expect(mounted.wrapper.find('table').text()).toContain('admin-role');
    });

    it('should show an error toast when the removal is refused', async () => {
        const mounted = await mountAccess(ACCESS_URL, {
            remove: () => {
                throw new Error('forbidden');
            },
        });

        removeButton(mounted).click();

        await vi.waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ variant: 'warning' })));
        expect(mounted.wrapper.find('table').text()).toContain('admin-role');
    });

    it('should page the targets when the list is longer than one page', async () => {
        const mounted = await mountAccess(ACCESS_URL, { rolesTotal: 45 });

        await openAssign(mounted);

        const page = buttonByText(document.querySelector('[role="dialog"]')!, (text) => text === '2');

        expect(page).toBeDefined();

        page!.click();
        await flushPromises();
        await flushPromises();

        const reads = mounted.httpClient.requests
            .filter((request) => request.method === 'GET' && new URL(request.url, 'http://localhost').pathname === '/roles')
            .map((request) => new URL(request.url, 'http://localhost').searchParams.get('page[offset]'));

        expect(reads.at(-1)).toEqual('10');
    });
});

const RECORD_ID = '2a7d9c1b-3e4f-4a5b-8c6d-7e8f9a0b1c2d';
const POLICY_ID = '6d5c4b3a-2f1e-4d0c-9b8a-7f6e5d4c3b2a';
const CHILD_POLICY_ID = '3b2a1f0e-9d8c-4b7a-8f6e-5d4c3b2a1f0e';
const ROOT_POLICY_FILTER = 'eq(parentId,null)';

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
        const mounted = await mountTracked(`/permissions/${RECORD_ID}/access/policies`, {
            [`GET /permissions/${RECORD_ID}`]: () => ({ data: { id: RECORD_ID, name: 'data_read' }, meta: {} }),
            // A root policy for the root predicate, a child for anything else.
            'GET /policies': (request: FakeRequest) => {
                const filter = new URL(request.url, 'http://localhost').searchParams.get('filter');

                return filter === ROOT_POLICY_FILTER ?
                    collection([{ id: POLICY_ID, name: 'group' }]) :
                    collection([{
                        id: CHILD_POLICY_ID,
                        name: 'group-child',
                        parentId: POLICY_ID,
                    }]);
            },
            '*': () => collection([]),
        });

        await vi.waitFor(() => expect(buttonByText(mounted.wrapper.element, (text) => text === 'Assign')).toBeDefined(), { timeout: 10_000 });
        buttonByText(mounted.wrapper.element, (text) => text === 'Assign')!.click();

        const reads = () => mounted.httpClient.requests
            .filter((request) => request.method === 'GET' &&
                new URL(request.url, 'http://localhost').pathname === '/policies')
            .map((request) => new URL(request.url, 'http://localhost').searchParams.get('filter'));

        await vi.waitFor(() => expect(reads()).toHaveLength(1), { timeout: 10_000 });
        expect(reads()[0]).toEqual(ROOT_POLICY_FILTER);

        await vi.waitFor(() => expect(dialogRows()).toHaveLength(1));

        expect(dialogRows()[0].textContent).toContain('group');
        expect(dialogRows()[0].textContent).not.toContain('group-child');
    });

    it('should edit the claim condition of an identity provider role mapping', async () => {
        const mounted = await mountTracked(`/identity-providers/${RECORD_ID}/access`, {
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
    });
});

const PERMISSION_ID = '1f2e3d4c-5b6a-4987-8a7b-6c5d4e3f2a1b';
const PERMISSION_JUNCTION_ID = '8a7b6c5d-4e3f-4a1b-9c8d-7e6f5a4b3c2d';
const PERMISSIONS_URL = `/users/${USER_ID}/access/permissions`;

type PermissionHandlers = {
    targets?: (request: FakeRequest) => unknown,
    /** The dialog's assignment lookup (a read filtered by permission ids). */
    assigned?: (request: FakeRequest) => unknown,
    update?: (request: FakeRequest) => unknown,
    create?: (request: FakeRequest) => unknown,
};

async function mountPermissions(path: string = PERMISSIONS_URL, handlers: PermissionHandlers = {}) {
    const mounted = await mountTracked(path, {
        [`GET /users/${USER_ID}`]: () => ({ data: { id: USER_ID, name: 'alice' }, meta: {} }),
        'GET /user-permissions': (request: FakeRequest) => (handlers.assigned &&
            new URL(request.url, 'http://localhost').searchParams.get('filter')?.includes('permissionId') ?
            handlers.assigned(request) :
            collection([{
                id: PERMISSION_JUNCTION_ID,
                userId: USER_ID,
                permissionId: PERMISSION_ID,
                policyId: null,
                realmScope: 'own',
                permission: {
                    id: PERMISSION_ID,
                    name: 'user_read',
                    builtIn: true,
                },
                createdAt: '2026-01-01T00:00:00.000Z',
            }])),
        'GET /permissions': handlers.targets ?? (() => collection([
            {
                id: PERMISSION_ID,
                name: 'user_read',
                builtIn: true,
            },
            { id: ROLE_OTHER, name: 'custom_read' },
            { id: ROLE_ASSIGNED, name: 'custom_write' },
        ])),
        [`POST /user-permissions/${PERMISSION_JUNCTION_ID}`]: handlers.update ?? ((request: FakeRequest) => ({
            data: { id: PERMISSION_JUNCTION_ID, ...(request.body as Record<string, unknown>) },
            meta: {},
        })),
        'GET /policies': () => collection([{ id: POLICY_ID, name: 'group' }]),
        'POST /user-permissions': handlers.create ?? ((request: FakeRequest) => ({
            data: { ...(request.body as Record<string, unknown>), id: 'new-id' },
            meta: {},
        })),
        '*': () => collection([]),
    });

    await vi.waitFor(() => expect(mounted.wrapper.find('table').exists()).toBe(true), { timeout: 10_000 });
    await flushPromises();

    return mounted;
}

function readsOf(mounted: Mounted, pathname: string) {
    return mounted.httpClient.requests
        .filter((request) => request.method === 'GET' &&
            new URL(request.url, 'http://localhost').pathname === pathname)
        .map((request) => new URL(request.url, 'http://localhost').searchParams);
}

describe('permission assignments', () => {
    beforeAll(warmRecordViews, 30_000);

    beforeEach(() => {
        show.mockClear();
        allow();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should render the policy binding control on a permission junction row only', async () => {
        const permissions = await mountPermissions();

        expect(permissions.wrapper.findAllComponents(APermissionPolicyBindingButton)).toHaveLength(1);

        const roles = await mountAccess();

        expect(roles.wrapper.findAllComponents(APermissionPolicyBindingButton)).toHaveLength(0);
    });

    it('should patch the junction when its binding is edited', async () => {
        const mounted = await mountPermissions();
        const binding = mounted.wrapper.findComponent(APermissionPolicyBindingButton);

        expect(binding.props('entity')).toEqual(expect.objectContaining({ id: PERMISSION_JUNCTION_ID, realmScope: 'own' }));

        await binding.find('button').trigger('click');
        await flushPromises();

        const any = Array.from(document.querySelectorAll<HTMLButtonElement>('button'))
            .find((button) => button.textContent?.trim() === 'Any realm')!;

        any.click();
        await flushPromises();
        await flushPromises();

        const posts = mounted.httpClient.requests.filter((request) => request.method === 'POST');

        expect(posts.map((request) => request.url)).toEqual([`user-permissions/${PERMISSION_JUNCTION_ID}`]);
        expect(posts[0].body).toEqual({ realmScope: 'any' });
    });

    it('should create a permission junction with its policy and realm scope in one request', async () => {
        const mounted = await mountPermissions();

        await openAssign(mounted);

        const binding = mounted.wrapper.findAllComponents(APermissionPolicyBindingButton)
            .find((component) => {
                const entity = component.props('entity') as Record<string, string>;

                return !entity.id && entity.permissionId === ROLE_OTHER;
            })!;

        expect(binding.props('entity')).toEqual({ userId: USER_ID, permissionId: ROLE_OTHER });

        await binding.find('button').trigger('click');
        await flushPromises();
        await flushPromises();

        const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('button'));

        buttons().find((button) => button.textContent?.trim() === 'Any realm')!.click();
        await flushPromises();

        const policyRow = Array.from(document.querySelectorAll<HTMLElement>('li'))
            .find((element) => element.textContent?.includes('group'))!;

        Array.from(policyRow.querySelectorAll<HTMLButtonElement>('button')).at(-1)!.click();
        await flushPromises();

        buttons().find((button) => button.textContent?.trim() === 'Add')!.click();
        await flushPromises();
        await flushPromises();

        const posts = mounted.httpClient.requests.filter((request) => request.method === 'POST');

        expect(posts.map((request) => request.url)).toEqual(['user-permissions']);
        expect(posts[0].body).toEqual({
            userId: USER_ID,
            permissionId: ROLE_OTHER,
            realmScope: 'any',
            policyId: POLICY_ID,
        });
    });

    it('should create a permission junction through its binding control only', async () => {
        const permissions = await mountPermissions();

        await openAssign(permissions);

        expect(document.querySelectorAll('[role="dialog"] [role="switch"]')).toHaveLength(0);
        expect(submitButton()).toBeUndefined();
        expect(optionRow('custom_read')!.querySelector('[data-assign-binding]')).not.toBeNull();
        expect(optionRow('user_read')!.querySelector('[data-assign-assigned]')).not.toBeNull();

        cleanup();

        const roles = await mountAccess();

        await openAssign(roles);

        expect(document.querySelectorAll('[role="dialog"] [role="switch"]')).toHaveLength(2);
        expect(submitButton()).toBeDefined();
        expect(document.querySelector('[data-assign-binding]')).toBeNull();
    });

    it('should list a deep-linked search with a single request', async () => {
        const mounted = await mountAccess(`${ACCESS_URL}?roleQ=adm`);

        await flushPromises();

        const reads = junctionReads(mounted);

        expect(reads).toHaveLength(1);
        expect(reads[0].get('filter')).toContain("contains(role.name,'adm')");
    });

    it('should search the display name and the localized label of a built-in target', async () => {
        const mounted = await mountPermissions(`${PERMISSIONS_URL}?permissionQ=${encodeURIComponent('Read users')}`);
        const filter = readsOf(mounted, '/user-permissions').at(-1)!.get('filter')!;

        expect(filter).toContain("contains(permission.name,'Read users')");
        expect(filter).toContain("contains(permission.displayName,'Read users')");
        expect(filter).toContain("in(permission.name,'user_read')");
        expect(filter).toContain("eq(permission.builtIn,'true')");
        expect(filter).toContain(`eq(userId,'${USER_ID}')`);
    });

    it('should show the localized label of a built-in target in the picker', async () => {
        const mounted = await mountPermissions();

        await openAssign(mounted);

        expect(optionRow('user_read')!.textContent).toContain('Read users');
        expect(optionRow('custom_read')).toBeDefined();
    });

    it('should offer no search without a read permission on the target', async () => {
        vi.restoreAllMocks();
        vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf')
            .mockImplementation(async (ctx: PermissionEvaluationContext) => {
                const names = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

                if (names.includes(PermissionName.ROLE_READ)) {
                    throw new Error('denied');
                }
            });

        const mounted = await mountAccess(`${ACCESS_URL}?roleQ=adm`);

        expect(mounted.wrapper.find('table').text()).toContain('admin-role');
        expect(mounted.wrapper.find('input[type="search"]').exists()).toBe(false);
        // A first read may carry the term before the verdict settles; the rows shown never do.
        expect(junctionReads(mounted).at(-1)!.get('filter')).not.toContain('role.name');
    });

    it('should name the assignment in the remove prompt before any async translation settles', async () => {
        translatorHeld.value = true;

        const mounted = await mountPermissions();

        removeButton(mounted).click();
        await flushPromises();

        expect(confirmDialog).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('Read users') }));
    });

    it('should name the row in the remove prompt while its title is still translating', async () => {
        translationHeld.value = true;

        const mounted = await mountAccess();

        removeButton(mounted).click();
        await flushPromises();

        expect(confirmDialog).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('admin-role') }));
    });
});
