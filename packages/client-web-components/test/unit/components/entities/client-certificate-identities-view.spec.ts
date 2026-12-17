/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { PermissionEvaluator } from '@authup/access';
import type { PermissionEvaluationContext } from '@authup/access';
import type { Client } from '@authup/core-kit';
import { PermissionName } from '@authup/core-kit';
import type { FakeHandlerMap, FakeRequest } from '@authup/core-http-kit/testing';
import { flushPromises } from '@vue/test-utils';
import { VCFormGroup, VCFormRadioGroup } from '@vuecs/forms';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    AClientCertificateIdentitiesView,
    AClientCertificateIdentityForm,
    AEntityDelete,
    AFormTrustAnchorPicker,
    CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS,
} from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const CLIENT_ID = '3f5a1c2e-7d4b-4e8a-9c0f-1a2b3c4d5e6f';
const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';
const ANCHOR_ID = '0b1f6a3e-2f5d-4a58-8d0e-6f3c1b7a9d42';
const OTHER_ANCHOR_ID = '9e2d7c11-4b3a-4c5e-a1f0-7d8e9f0a1b2c';
const IDENTITY_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const SUBJECT = 'CN=hub-client, O=Example';
const LONG_BODY = 'A'.repeat(64);
const PEM = `-----BEGIN CERTIFICATE-----\n${LONG_BODY}\n-----END CERTIFICATE-----`;

const identity = {
    id: IDENTITY_ID,
    type: 'subject',
    value: SUBJECT,
    trustAnchorId: ANCHOR_ID,
    clientId: CLIENT_ID,
    realmId: REALM_ID,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
};

function anchor(id: string, name: string) {
    return {
        id,
        name,
        enabled: true,
        realmId: REALM_ID,
    };
}

function listHandlers(joined: boolean): FakeHandlerMap {
    return {
        'GET /client-certificate-identities': () => ({
            data: [joined ? { ...identity, trustAnchor: anchor(ANCHOR_ID, 'partner-ca') } : identity],
            meta: {
                total: 1,
                limit: 10,
                offset: 0,
            },
        }),
        'GET /trust-anchors': () => ({
            data: [anchor(ANCHOR_ID, 'partner-ca'), anchor(OTHER_ANCHOR_ID, 'other-ca')],
            meta: {
                total: 2,
                limit: 50,
                offset: 0,
            },
        }),
    };
}

function allow(...names: string[]) {
    vi.spyOn(PermissionEvaluator.prototype, 'preEvaluateOneOf').mockImplementation(async (ctx: PermissionEvaluationContext) => {
        const requested = Array.isArray(ctx.name) ? ctx.name : [ctx.name];

        const denied = requested.every((name) => !names.includes(name));

        if (denied) {
            throw new Error('denied');
        }
    });
}

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function mountView(entity: Partial<Client> = {}, handlers: FakeHandlerMap = listHandlers(true)) {
    const result = mountKitComponent(
        AClientCertificateIdentitiesView,
        {
            entity: {
                id: CLIENT_ID,
                realmId: REALM_ID,
                name: 'hub',
                authMethod: 'tls',
                ...entity,
            } as Client,
        },
        handlers,
        {},
        { stubs: { VCIcon: true } },
    );

    mounted.push(result.wrapper);

    return result;
}

const EMPTY_LIST : FakeHandlerMap = {
    'GET /client-certificate-identities': () => ({
        data: [],
        meta: {
            total: 0,
            limit: 10,
            offset: 0,
        },
    }),
};

const CLIENT_URI = `urn:authup:client:${CLIENT_ID}`;

const ANCHOR_RECORD : FakeHandlerMap = {
    [`GET /trust-anchors/${ANCHOR_ID}`]: () => ({
        data: anchor(ANCHOR_ID, 'partner-ca'),
        meta: {},
    }),
};

function mountForm(handlers: FakeHandlerMap = {}) {
    const result = mountKitComponent(
        AClientCertificateIdentityForm,
        { clientId: CLIENT_ID, realmId: REALM_ID },
        {
            ...listHandlers(true),
            ...ANCHOR_RECORD,
            ...handlers,
        },
        {},
        { stubs: { VCIcon: true } },
    );

    mounted.push(result.wrapper);

    return result;
}

function pickAnchor(wrapper: ReturnType<typeof mountForm>['wrapper'], id: string = ANCHOR_ID) {
    wrapper.findComponent(AFormTrustAnchorPicker).vm.$emit('change', [id]);
}

async function chooseType(wrapper: ReturnType<typeof mountForm>['wrapper'], type: string) {
    wrapper.findComponent(VCFormRadioGroup).vm.$emit('update:modelValue', type);

    await flushPromises();
}

function findCreate(requests: FakeRequest[]) {
    return requests.find((request) => request.method === 'POST' && request.url.startsWith('client-certificate-identities'));
}

describe('AClientCertificateIdentitiesView', () => {
    it('should read the identities with any permission of the read set', () => {
        expect(CLIENT_CERTIFICATE_IDENTITY_ACCESS_PERMISSIONS).toEqual([
            PermissionName.CLIENT_READ,
            PermissionName.CLIENT_UPDATE,
            PermissionName.CLIENT_DELETE,
        ]);
    });

    it('should list the anchor name, the type and the value', async () => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper, httpClient } = mountView();

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain(SUBJECT));

        expect(wrapper.find('table').text()).toContain('partner-ca');
        expect(wrapper.find('tbody').text()).toContain('Subject');

        const read = httpClient.requests.find((request) => request.url.startsWith('client-certificate-identities'));

        expect(read?.url).toContain('trustAnchor');
    });

    it('should name the anchor by id when it is not joined', async () => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper } = mountView({}, listHandlers(false));

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain(SUBJECT));

        expect(wrapper.find('table').text()).toContain(ANCHOR_ID);
    });

    it('should offer neither add nor delete without client_update', async () => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper } = mountView();

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain(SUBJECT));

        expect(wrapper.findComponent(AEntityDelete).exists()).toBe(false);
        expect(wrapper.text()).not.toContain('Add');
    });

    it('should offer add and delete with client_update', async () => {
        allow(PermissionName.CLIENT_UPDATE);

        const { wrapper } = mountView();

        await vi.waitFor(() => expect(wrapper.findComponent(AEntityDelete).exists()).toBe(true));

        expect(wrapper.text()).toContain('Add');
    });

    it('should render nothing without a permission that reads the identities', async () => {
        allow(PermissionName.CLIENT_CREATE);

        const { wrapper, httpClient } = mountView();

        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(false);
        expect(httpClient.requests.filter((request) => request.url.startsWith('client-certificate-identities'))).toHaveLength(0);
    });

    it('should hint that the identities apply to TLS authentication only for another method', async () => {
        allow(PermissionName.CLIENT_READ);

        const secret = mountView({ authMethod: 'secret' });

        await vi.waitFor(() => expect(secret.wrapper.find('table').exists()).toBe(true));
        expect(secret.wrapper.text()).toContain('Only used when the client authenticates with a TLS certificate.');

        const tls = mountView({ authMethod: 'tls' });

        await vi.waitFor(() => expect(tls.wrapper.find('table').exists()).toBe(true));
        expect(tls.wrapper.text()).not.toContain('Only used when the client authenticates with a TLS certificate.');
    });

    it.each([
        ['dns', 'etl.example.com', 'DNS name'],
        ['uri', 'spiffe://example.org/etl', 'URI'],
    ])('should name the type %s', async (type, value, label) => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper } = mountView({}, {
            'GET /client-certificate-identities': () => ({
                data: [{
                    ...identity,
                    type,
                    value,
                }],
                meta: {
                    total: 1,
                    limit: 10,
                    offset: 0,
                },
            }),
        });

        await vi.waitFor(() => expect(wrapper.find('tbody').text()).toContain(value));

        expect(wrapper.find('tbody').text()).toContain(label);
    });

    it('should say which certificate counts for a client without an identity', async () => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper } = mountView({}, EMPTY_LIST);

        await vi.waitFor(() => expect(wrapper.text()).toContain(CLIENT_URI));
    });

    it('should not name the URI of the client next to an identity', async () => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper } = mountView();

        await vi.waitFor(() => expect(wrapper.find('table').text()).toContain(SUBJECT));

        expect(wrapper.text()).not.toContain(CLIENT_URI);
    });

    it('should not claim that a client has no identity when the list can not be loaded', async () => {
        allow(PermissionName.CLIENT_READ);

        const { wrapper } = mountView({}, {
            'GET /client-certificate-identities': () => {
                throw new Error('unreachable');
            },
        });

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
        await flushPromises();

        expect(wrapper.text()).not.toContain(CLIENT_URI);
    });

    it('should emit failed when the list can not be loaded', async () => {
        allow(...Object.values(PermissionName));

        const { wrapper } = mountView({}, {
            'GET /client-certificate-identities': () => {
                throw new Error('unreachable');
            },
        });

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
    });

    it('should emit failed when a delete is refused', async () => {
        allow(...Object.values(PermissionName));

        const { wrapper } = mountView();

        await vi.waitFor(() => expect(wrapper.findComponent(AEntityDelete).exists()).toBe(true));

        const error = new Error('forbidden');

        wrapper.findComponent(AEntityDelete).vm.$emit('failed', error);

        expect(wrapper.emitted('failed')).toEqual([[error]]);
    });
});

describe('AClientCertificateIdentityForm', () => {
    const CREATE : FakeHandlerMap = {
        'POST /client-certificate-identities': (request: FakeRequest) => ({
            data: { ...identity, ...(request.body as Record<string, unknown>) },
            meta: {},
        }),
    };

    it('should post the trimmed value for the chosen anchor', async () => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await wrapper.find('textarea').setValue(`  ${SUBJECT}\n`);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findCreate(httpClient.requests)?.body).toEqual({
            clientId: CLIENT_ID,
            trustAnchorId: ANCHOR_ID,
            type: 'subject',
            value: SUBJECT,
        });
        expect(wrapper.emitted('created')).toHaveLength(1);
        expect(wrapper.emitted('created')![0]![0]).toMatchObject({ trustAnchor: { name: 'partner-ca' } });
    });

    it.each([
        ['an escaped space at the end', ' CN=\\ a\\ ', 'CN=\\ a\\ '],
        ['one of several spaces at the end', 'CN=a\\  \n', 'CN=a\\ '],
        ['no space after an escaped backslash', 'CN=a\\\\ \n', 'CN=a\\\\'],
        ['no line break after a backslash', 'CN=a\\\n', 'CN=a\\'],
    ])('should keep %s', async (_label, text, value) => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await wrapper.find('textarea').setValue(text);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findCreate(httpClient.requests)?.body).toMatchObject({ value });
    });

    it.each([
        ['a value', 'a'.repeat(481)],
        ['a certificate', '-----BEGIN CERTIFICATE-----'],
    ])('should explain why %s is refused without a request', async (_label, text) => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await flushPromises();

        const findGroup = () => wrapper.findAllComponents(VCFormGroup).at(-1)!;

        expect(findGroup().props('validation')).toMatchObject({ messages: [] });

        await wrapper.find('textarea').setValue(text);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findGroup().props('validation')).toMatchObject({ severity: 'warning', messages: [{ value: expect.any(String) }] });
        expect(findCreate(httpClient.requests)).toBeUndefined();

        await wrapper.find('textarea').setValue(SUBJECT);
        await flushPromises();

        expect(findGroup().props('validation')).toMatchObject({ messages: [] });
    });

    it('should post a pasted certificate as the certificate', async () => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await wrapper.find('textarea').setValue(`${PEM}\n`);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findCreate(httpClient.requests)?.body).toEqual({
            clientId: CLIENT_ID,
            trustAnchorId: ANCHOR_ID,
            type: 'subject',
            certificate: PEM,
        });
    });

    it('should post a certificate pasted with the text openssl prints above it', async () => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await wrapper.find('textarea').setValue(`subject=CN=etl\n${PEM}\n`);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findCreate(httpClient.requests)?.body).toEqual({
            clientId: CLIENT_ID,
            trustAnchorId: ANCHOR_ID,
            type: 'subject',
            certificate: `subject=CN=etl\n${PEM}`,
        });
    });

    it.each([
        ['dns', 'etl.example.com'],
        ['uri', 'spiffe://example.org/etl'],
    ])('should post the value and a certificate with the chosen type %s', async (type, value) => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await chooseType(wrapper, type);

        for (const [text, key] of [[value, 'value'], [PEM, 'certificate']] as const) {
            httpClient.requests.length = 0;

            await wrapper.find('textarea').setValue(text);
            await wrapper.find('form').trigger('submit');
            await flushPromises();

            expect(findCreate(httpClient.requests)?.body).toEqual({
                clientId: CLIENT_ID,
                trustAnchorId: ANCHOR_ID,
                type,
                [key]: text,
            });
        }
    });

    it('should explain the value of the chosen type', async () => {
        const { wrapper } = mountForm();

        await flushPromises();

        expect(wrapper.text()).toContain('CN=etl, O=Example');

        await chooseType(wrapper, 'dns');

        expect(wrapper.text()).toContain('etl.example.com');
        expect(wrapper.text()).not.toContain('CN=etl, O=Example');

        await chooseType(wrapper, 'uri');

        expect(wrapper.text()).toContain('spiffe://example.org/etl');
    });

    it('should not submit before an anchor is chosen', async () => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        await wrapper.find('textarea').setValue(SUBJECT);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findCreate(httpClient.requests)).toBeUndefined();
    });

    it('should read the anchors of the realm of the client', async () => {
        const { httpClient } = mountForm();

        await flushPromises();

        const read = httpClient.requests.find((request) => request.url.startsWith('trust-anchors'));

        expect(decodeURIComponent(read!.url)).toContain(REALM_ID);
    });

    it('should send a search term together with the realm filter', async () => {
        const { wrapper, httpClient } = mountForm();

        await flushPromises();

        await wrapper.findComponent(AFormTrustAnchorPicker).find('input').setValue('partner');

        await vi.waitFor(() => {
            const searched = httpClient.requests
                .filter((request) => request.url.startsWith('trust-anchors'))
                .map((request) => decodeURIComponent(request.url))
                .filter((url) => url.includes('partner'));

            expect(searched.length).toBeGreaterThan(0);
            expect(searched[0]).toContain(REALM_ID);
        });
    });

    it('should not submit an empty text', async () => {
        const { wrapper, httpClient } = mountForm(CREATE);

        await flushPromises();

        pickAnchor(wrapper);
        await flushPromises();

        const isDisabled = () => wrapper.find('button[type="submit"]').attributes('disabled') !== undefined;

        expect(isDisabled()).toBe(true);

        await wrapper.find('textarea').setValue(SUBJECT);
        await flushPromises();

        expect(isDisabled()).toBe(false);

        await wrapper.find('textarea').setValue(' '.repeat(3));
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(findCreate(httpClient.requests)).toBeUndefined();
    });

    it('should show the message of a refused write and leave the report to the form', async () => {
        const { wrapper } = mountForm({
            'POST /client-certificate-identities': () => {
                throw Object.assign(new Error('Request failed'), {
                    response: {
                        status: 409,
                        data: { code: 'entity_conflict', message: 'The certificate identity already exists.' },
                    },
                });
            },
        });

        await flushPromises();

        pickAnchor(wrapper);
        await wrapper.find('textarea').setValue(SUBJECT);
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(wrapper.text()).toContain('The certificate identity already exists.');
        expect(wrapper.emitted('failed')).toBeUndefined();
        expect(wrapper.emitted('created')).toBeUndefined();
    });

    it('should emit failed for a failure that has no place in the form', async () => {
        const { wrapper } = mountForm({
            'GET /trust-anchors': () => {
                throw new Error('unreachable');
            },
        });

        await vi.waitFor(() => expect(wrapper.emitted('failed')).toHaveLength(1));
    });
});
