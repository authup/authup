/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { BuiltInPolicyType, PolicyDefaultDefinitions } from '@authup/access';
import type { FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { APermissionCheckDialog } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const USER_ID = '0b5c8f3e-1d2a-4c6b-9e7f-8a9b0c1d2e3f';
const REALM_ID = '2d4e6f80-1a3b-4c5d-8e7f-9a0b1c2d3e4f';
const GRANTED_ID = '6f0c8a52-3b1e-4c2d-9a7f-1e2d3c4b5a60';
const DENIED_ID = '7a1d9b63-4c2f-4d3e-8b80-2f3e4d5c6b71';
const MISSING_ID = '5e4d3c2b-1a09-4f8e-8d7c-6b5a49382716';
const POLICY_ID = '3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a';

const POLICY_HANDLERS : FakeHandlerMap = {
    'GET /policies/@types': () => ({
        data: PolicyDefaultDefinitions.map((definition) => ({
            type: definition.type,
            builtIn: true,
            options: null,
            data: definition.descriptor.data,
        })),
        meta: { total: PolicyDefaultDefinitions.length },
    }),
    'GET /permission-policies': () => ({
        data: [{ permissionId: GRANTED_ID, policyId: POLICY_ID }],
        meta: {
            total: 1,
            limit: 50,
            offset: 0,
        },
    }),
    [`GET /policies/${POLICY_ID}/expanded`]: () => ({
        data: {
            id: POLICY_ID,
            type: BuiltInPolicyType.COMPOSITE,
            children: [
                { type: BuiltInPolicyType.ATTRIBUTES },
                { type: BuiltInPolicyType.IDENTITY },
            ],
        },
        meta: {},
    }),
};

const HANDLERS : FakeHandlerMap = {
    'GET /permissions': () => ({
        data: [
            { id: GRANTED_ID, name: 'user_read' },
            { id: DENIED_ID, name: 'custom_write' },
            { id: MISSING_ID, name: 'gone_read' },
        ],
        meta: {
            total: 3,
            limit: 20,
            offset: 0,
        },
    }),
    [`POST /permissions/${GRANTED_ID}/check`]: () => ({ status: 'success' }),
    [`POST /permissions/${DENIED_ID}/check`]: () => ({
        status: 'error',
        data: { code: 'permission_evaluation_failed', message: 'The evaluation of permission custom_write failed.' },
    }),
    [`POST /permissions/${MISSING_ID}/check`]: () => ({
        status: 'error',
        data: {
            code: 'entity_not_found',
            message: 'The entity was not found.',
            issues: [{
                type: 'item',
                code: 'value_invalid',
                message: 'The identity is invalid.',
                path: ['identity'],
            }],
            entity: 'permission',
        },
    }),
};

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
});

function mountDialog(handlers: FakeHandlerMap = HANDLERS) {
    const result = mountKitComponent(APermissionCheckDialog, {
        open: true,
        subject: 'user',
        subjectId: USER_ID,
        subjectRealmId: REALM_ID,
    }, handlers, {}, { stubs: { VCIcon: true } });

    mounted.push(result.wrapper);

    return result;
}

function typeInto(element: Element | null, value: string) {
    const input = element as HTMLTextAreaElement;

    input.value = value;
    input.dispatchEvent(new Event('input'));
}

function option(id: string) {
    return document.querySelector<HTMLElement>(`[data-check-option="${CSS.escape(id)}"]`);
}

async function runCheck(id: string) {
    option(id)!.click();
    await flushPromises();
    document.querySelector<HTMLButtonElement>('[data-check-run]')!.click();
    await flushPromises();
    await flushPromises();
}

function checkBodies(requests: FakeRequest[], id: string) {
    return requests
        .filter((request) => request.method === 'POST' && request.url.startsWith(`permissions/${id}/check`))
        .map((request) => request.body);
}

describe('APermissionCheckDialog', () => {
    it('should check a permission for the subject it names', async () => {
        const { httpClient } = mountDialog();

        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull());
        await runCheck(GRANTED_ID);

        expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([{ identity: { type: 'user', id: USER_ID } }]);
        expect(option(GRANTED_ID)!.querySelector('[data-check-icon]')!.getAttribute('data-check-icon')).toEqual('granted');
    });

    it('should mark a refused evaluation as denied without emitting failed', async () => {
        const { wrapper } = mountDialog();

        await vi.waitFor(() => expect(option(DENIED_ID)).not.toBeNull());
        await runCheck(DENIED_ID);

        const icon = option(DENIED_ID)!.querySelector('[data-check-icon]')!;

        expect(icon.getAttribute('data-check-icon')).toEqual('denied');
        expect(icon.getAttribute('aria-label')).toEqual('Denied');
        expect(option(DENIED_ID)!.textContent).toContain('The evaluation of permission custom_write failed.');
        expect(wrapper.emitted('failed')).toBeUndefined();
    });

    it('should emit failed for a check that could not be evaluated', async () => {
        const { wrapper } = mountDialog();

        await vi.waitFor(() => expect(option(MISSING_ID)).not.toBeNull());
        await runCheck(MISSING_ID);

        expect(option(MISSING_ID)!.querySelector('[data-check-icon]')).toBeNull();
        expect(wrapper.emitted('failed')).toHaveLength(1);

        const error = wrapper.emitted('failed')![0][0] as Error & {
            code?: string,
            issues?: unknown[],
            entity?: string
        };

        // what the server answered, so a host translates it with its issues and placeholders
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toEqual('The entity was not found.');
        expect(error.code).toEqual('entity_not_found');
        expect(error.issues).toHaveLength(1);
        expect(error.entity).toEqual('permission');
    });

    it('should emit failed when the permissions cannot be read', async () => {
        const { wrapper } = mountDialog({
            'GET /permissions': () => {
                throw new Error('unavailable');
            },
        });

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
        expect((wrapper.emitted('failed')![0][0] as Error).message).toContain('unavailable');
    });

    it('should generate a field per data key the permission\'s policies read, the JSON merged over them', async () => {
        const { httpClient } = mountDialog({ ...HANDLERS, ...POLICY_HANDLERS });

        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull());
        option(GRANTED_ID)!.click();
        await flushPromises();
        await flushPromises();

        const fields = [...document.querySelectorAll('[data-check-data-field]')]
            .map((field) => field.getAttribute('data-check-data-field'));

        expect(fields).toEqual(['attributes']);

        const attributes = document.querySelector('[data-check-data-field="attributes"] textarea');

        typeInto(attributes, '[1]');
        await flushPromises();

        expect(document.querySelector('[data-check-data-field-invalid]')).not.toBeNull();
        expect(document.querySelector<HTMLButtonElement>('[data-check-run]')!.disabled).toBe(true);

        typeInto(attributes, '{ "name": "admin", "realmId": null }');
        typeInto(document.querySelector('[data-check-data-input]'), '{ "date": "2026-01-01T00:00:00.000Z", "identity": { "id": "other" } }');
        await flushPromises();

        document.querySelector<HTMLButtonElement>('[data-check-run]')!.click();
        await flushPromises();
        await flushPromises();

        expect(checkBodies(httpClient.requests, GRANTED_ID)).toEqual([{
            attributes: { name: 'admin', realmId: null },
            date: '2026-01-01T00:00:00.000Z',
            identity: { type: 'user', id: USER_ID },
        }]);
    });
    it('should read every page of the permission\'s policy bindings', async () => {
        const second = '4d3c2b1a-0f9e-4d7c-8b6a-5f4e3d2c1b0a';

        mountDialog({
            ...HANDLERS,
            ...POLICY_HANDLERS,
            'GET /permission-policies': (request) => {
                const offset = Number(/offset%5D=(\d+)|offset\]=(\d+)/.exec(request.url)?.slice(1).find(Boolean) ?? 0);

                return {
                    data: [{ permissionId: GRANTED_ID, policyId: offset === 0 ? POLICY_ID : second }],
                    meta: {
                        total: 2,
                        limit: 50,
                        offset,
                    },
                };
            },
            [`GET /policies/${second}/expanded`]: () => ({
                data: { id: second, type: BuiltInPolicyType.DATE },
                meta: {},
            }),
        });

        await vi.waitFor(() => expect(option(GRANTED_ID)).not.toBeNull());
        option(GRANTED_ID)!.click();
        await flushPromises();
        await flushPromises();
        await flushPromises();

        const fields = [...document.querySelectorAll('[data-check-data-field]')]
            .map((field) => field.getAttribute('data-check-data-field'));

        expect(fields).toEqual(['attributes', 'date']);
    });
});
