/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    AJunctionAssignments,
    APermissionPolicyBindingButton,
    CLIENT_PERMISSION_JUNCTION,
    ROLE_USER_JUNCTION,
    USER_ROLE_JUNCTION,
} from '../../../../src/index.ts';
import type { JunctionDefinition } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const OWNER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const TARGET_ASSIGNED = '5c1f0d1e-0a3b-4f6e-8d2c-1b2a3c4d5e6f';
const TARGET_OTHER = '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b';
const JUNCTION_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const POLICY_ID = '6d5c4b3a-2f1e-4d0c-9b8a-7f6e5d4c3b2a';

const EMPTY_PAGE = {
    data: [],
    meta: {
        total: 0,
        limit: 10,
        offset: 0,
    },
};

function userRoleHandlers(overrides: FakeHandlerMap = {}) : FakeHandlerMap {
    return {
        'GET /user-roles': () => ({
            data: [{
                id: JUNCTION_ID,
                userId: OWNER_ID,
                roleId: TARGET_ASSIGNED,
                role: { id: TARGET_ASSIGNED, name: 'admin-role' },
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
                { id: TARGET_ASSIGNED, name: 'admin-role' },
                { id: TARGET_OTHER, name: 'editor-role' },
            ],
            meta: {
                total: 2,
                limit: 20,
                offset: 0,
            },
        }),
        'POST /user-roles': (request: FakeRequest) => ({
            data: { ...(request.body as Record<string, unknown>), id: 'new-id' },
            meta: {},
        }),
        '*': () => EMPTY_PAGE,
        ...overrides,
    };
}

function pathOf(request: FakeRequest) {
    return new URL(request.url, 'http://localhost').pathname.replace(/^\//, '');
}

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

beforeEach(() => {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockResolvedValue(undefined);
});

function mountAssignments(definition: JunctionDefinition, handlers: FakeHandlerMap) {
    const result = mountKitComponent(AJunctionAssignments, {
        entity: { id: OWNER_ID, realmId: null },
        definition,
    }, handlers);

    mounted.push(result.wrapper);

    return result;
}

function buttonByText(root: ParentNode, matcher: (text: string) => boolean) {
    return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
        .find((button) => matcher(button.textContent?.trim() ?? ''));
}

/** Opens the assign dialog of a mounted view; it renders into the document. */
async function openDialog(root: ParentNode) {
    await vi.waitFor(() => expect(buttonByText(root, (text) => text === 'Assign')).toBeDefined());
    buttonByText(root, (text) => text === 'Assign')!.click();
    await flushPromises();
    await flushPromises();
}

/** The switch of the dialog row naming the candidate. */
function candidateSwitch(name: string) {
    const row = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] tr'))
        .find((element) => element.textContent?.includes(name));

    return row?.querySelector<HTMLButtonElement>('[role="switch"]') ?? null;
}


describe('AJunctionAssignments', () => {
    it('should list the owner\'s rows of the junction the definition names', async () => {
        const { wrapper, httpClient } = mountAssignments(USER_ROLE_JUNCTION, userRoleHandlers());

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('admin-role'));

        const read = httpClient.requests.find((request) => request.method === 'GET' && pathOf(request) === 'user-roles')!;
        const params = new URL(read.url, 'http://localhost').searchParams;

        expect(params.get('filter')).toEqual(`eq(userId,'${OWNER_ID}')`);
        expect(params.get('include')).toEqual('role');
        expect(params.get('sort')).toEqual('role.name');
    });

    it('should list the other direction of a junction from its own definition', async () => {
        const { wrapper, httpClient } = mountAssignments(ROLE_USER_JUNCTION, {
            'GET /user-roles': () => ({
                data: [{
                    id: JUNCTION_ID,
                    userId: TARGET_ASSIGNED,
                    roleId: OWNER_ID,
                    user: { id: TARGET_ASSIGNED, name: 'alice' },
                    createdAt: '2026-01-01T00:00:00.000Z',
                }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            }),
            '*': () => EMPTY_PAGE,
        });

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain('alice'));

        const read = httpClient.requests.find((request) => request.method === 'GET' && pathOf(request) === 'user-roles')!;
        const params = new URL(read.url, 'http://localhost').searchParams;

        expect(params.get('filter')).toEqual(`eq(roleId,'${OWNER_ID}')`);
        expect(params.get('include')).toEqual('user');
    });

    it('should emit failed when the rows cannot be read', async () => {
        const { wrapper } = mountAssignments(USER_ROLE_JUNCTION, userRoleHandlers({
            'GET /user-roles': () => {
                throw new Error('forbidden');
            },
        }));

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
        expect((wrapper.emitted('failed')![0][0] as Error).message).toContain('forbidden');
    });

    it('should render the policy binding control on a permission junction only', async () => {
        const permission = mountAssignments(CLIENT_PERMISSION_JUNCTION, {
            'GET /client-permissions': () => ({
                data: [{
                    id: JUNCTION_ID,
                    clientId: OWNER_ID,
                    permissionId: TARGET_ASSIGNED,
                    permission: { id: TARGET_ASSIGNED, name: 'user_read' },
                    createdAt: '2026-01-01T00:00:00.000Z',
                }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            }),
            '*': () => EMPTY_PAGE,
        });
        const role = mountAssignments(USER_ROLE_JUNCTION, userRoleHandlers());

        await vi.waitFor(() => expect(permission.wrapper.find('table').text()).toContain('user_read'));
        await vi.waitFor(() => expect(role.wrapper.find('table').text()).toContain('admin-role'));

        expect(permission.wrapper.findComponent(APermissionPolicyBindingButton).exists()).toBe(true);
        expect(role.wrapper.findComponent(APermissionPolicyBindingButton).exists()).toBe(false);
    });
});

describe('AJunctionAssignments assign dialog', () => {
    it('should create one junction row per selected target', async () => {
        const { wrapper, httpClient } = mountAssignments(USER_ROLE_JUNCTION, userRoleHandlers());

        await openDialog(wrapper.element);
        await vi.waitFor(() => expect(candidateSwitch('editor-role')).not.toBeNull());

        expect(candidateSwitch('admin-role')!.disabled).toBe(true);

        candidateSwitch('editor-role')!.click();
        await flushPromises();
        buttonByText(document, (text) => text.startsWith('Assign selected'))!.click();

        await vi.waitFor(() => expect(httpClient.requests.some((request) => request.method === 'POST')).toBe(true));

        const posts = httpClient.requests.filter((request) => request.method === 'POST' && pathOf(request) === 'user-roles');

        expect(posts.map((request) => request.body)).toEqual([{ userId: OWNER_ID, roleId: TARGET_OTHER }]);
    });

    it('should forward a refused assignment as failed', async () => {
        const { wrapper } = mountAssignments(USER_ROLE_JUNCTION, userRoleHandlers({
            'POST /user-roles': () => {
                throw new Error('The user role already exists.');
            },
        }));

        await openDialog(wrapper.element);
        await vi.waitFor(() => expect(candidateSwitch('editor-role')).not.toBeNull());

        candidateSwitch('editor-role')!.click();
        await flushPromises();
        buttonByText(document, (text) => text.startsWith('Assign selected'))!.click();

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
        expect((wrapper.emitted('failed')![0][0] as Error).message).toContain('already exists');
    });

    it('should create a permission junction with the binding its control submits', async () => {
        const { wrapper, httpClient } = mountAssignments(CLIENT_PERMISSION_JUNCTION, {
            'GET /permissions': () => ({
                data: [{ id: TARGET_OTHER, name: 'user_read' }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            }),
            'POST /client-permissions': (request: FakeRequest) => ({
                data: { ...(request.body as Record<string, unknown>), id: 'new-id' },
                meta: {},
            }),
            '*': () => EMPTY_PAGE,
        });

        await openDialog(wrapper.element);

        const control = await vi.waitFor(() => {
            const found = wrapper.findAllComponents(APermissionPolicyBindingButton)
                .find((component) => !(component.props('entity') as Record<string, string>).id);

            expect(found).toBeDefined();

            return found!;
        });

        expect(control.props('entity')).toEqual({ clientId: OWNER_ID, permissionId: TARGET_OTHER });
        expect(document.querySelector('[role="dialog"] [role="switch"]')).toBeNull();

        const submit = control.props('submit') as (payload: Record<string, string>) => Promise<boolean>;

        await expect(submit({ realmScope: 'any', policyId: POLICY_ID })).resolves.toBe(true);

        const posts = httpClient.requests.filter((request) => request.method === 'POST');

        expect(posts.map((request) => request.body)).toEqual([{
            clientId: OWNER_ID,
            permissionId: TARGET_OTHER,
            realmScope: 'any',
            policyId: POLICY_ID,
        }]);
    });

    it('should forward a failure of a permission binding control as failed', async () => {
        const { wrapper } = mountAssignments(CLIENT_PERMISSION_JUNCTION, {
            'GET /permissions': () => ({
                data: [{ id: TARGET_OTHER, name: 'user_read' }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            }),
            '*': () => EMPTY_PAGE,
        });

        await openDialog(wrapper.element);
        await vi.waitFor(() => expect(wrapper.findComponent(APermissionPolicyBindingButton).exists()).toBe(true));

        const error = new Error('The policy could not be bound.');

        wrapper.findComponent(APermissionPolicyBindingButton).vm.$emit('failed', error);

        expect(wrapper.emitted('failed')).toEqual([[error]]);
    });

    it('should emit failed when the targets cannot be read', async () => {
        const { wrapper } = mountAssignments(USER_ROLE_JUNCTION, userRoleHandlers({
            'GET /roles': () => {
                throw new Error('unavailable');
            },
        }));

        await openDialog(wrapper.element);

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
        expect((wrapper.emitted('failed')![0][0] as Error).message).toContain('unavailable');
    });
});
