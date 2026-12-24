/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AClientScopes } from '@authup/client-web-components';
import type { Client } from '@authup/core-kit';
import { ClientAuthMethod } from '@authup/core-kit';
import type { FakeClient, FakeHandlerMap } from '@authup/core-http-kit/testing';
import { createFakeClient } from '@authup/core-http-kit/testing';
import type { VueWrapper } from '@vue/test-utils';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
import { VCButton } from '@vuecs/button';
import { VCFormSwitch } from '@vuecs/forms';
import { VCModal } from '@vuecs/overlays';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { h } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import ClientSignInTest from '../../src/record/ClientSignInTest.vue';
import {
    readAttempt,
    saveAttempt,
    saveResult,
} from '../../src/record/client-test/index.ts';
import { AdminRouteName } from '../../src/route/index.ts';
import type { MountWithAdminContextOptions } from '../utils/index.ts';
import { mountWithAdminContext } from '../utils/index.ts';

// the token panel calls the API through a client of its own, without the
// console client's renewal hook
const testHTTP = vi.hoisted(() => ({ client: undefined as unknown, baseURL: undefined as string | undefined }));

vi.mock('../../src/record/client-test/http.ts', () => ({
    createTestHTTPClient: (baseURL: string) => {
        testHTTP.baseURL = baseURL;

        return testHTTP.client;
    },
}));

const CLIENT_ID = '3f5a1c2e-7d4b-4e8a-9c0f-1a2b3c4d5e6f';
const now = new Date(0).toISOString();

function buildClient(input: Partial<Client> = {}) : Client {
    return {
        id: CLIENT_ID,
        active: true,
        builtIn: false,
        authMethod: 'none',
        tokenBindingMethod: 'none',
        name: 'hub',
        displayName: null,
        description: null,
        secret: null,
        secretHashed: false,
        secretEncrypted: false,
        redirectUri: 'https://app.example.com/cb',
        postLogoutRedirectUri: null,
        backchannelLogoutUri: null,
        grantTypes: null,
        baseUrl: null,
        createdAt: now,
        updatedAt: now,
        realmId: 'r1',
        realm: undefined,
        pathId: null,
        path: null,
        accessPolicyId: null,
        accessPolicy: null,
        ...input,
    } as Client;
}

function encodeSegment(value: Record<string, unknown>) : string {
    return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function buildToken(payload: Record<string, unknown>) : string {
    return `${encodeSegment({ alg: 'RS256' })}.${encodeSegment(payload)}.sig`;
}

const emptyScopes : FakeHandlerMap = {
    'GET /client-scopes': () => ({
        data: [{
            id: 'cs-1',
            clientId: CLIENT_ID,
            scopeId: 's-1',
            scope: {
                id: 's-1',
                name: 'openid',
                builtIn: true,
                displayName: null,
            },
        }],
        meta: {
            total: 1,
            limit: 10,
            offset: 0,
        },
    }),
};

async function pickScope(wrapper: VueWrapper) {
    await vi.waitFor(() => expect(wrapper.findComponent(AClientScopes).findComponent(VCFormSwitch).exists()).toBe(true));

    wrapper.findComponent(AClientScopes).findComponent(VCFormSwitch).vm.$emit('update:modelValue', true);
    await flushPromises();
}

function toggleSwitch(wrapper: VueWrapper, value: boolean) {
    wrapper.find('[data-client-test-enable]').findComponent(VCFormSwitch).vm.$emit('update:modelValue', value);
}

/** The result modal renders into the document body, outside the mounted wrapper. */
function inModal(selector: string) : DOMWrapper<Element> {
    return new DOMWrapper(document.body.querySelector(selector) ?? document.createElement('template'));
}

function modalHas(selector: string) : boolean {
    return document.body.querySelector(selector) !== null;
}

const callbackURI = (base = '') => new URL(`${base}/clients/test/callback`, window.location.origin).href;

async function mountTest(
    entity: Client,
    handlers: FakeHandlerMap = {},
    options: MountWithAdminContextOptions = {},
) {
    const routes : RouteRecordRaw[] = options.routes ?? [
        {
            path: `${options.base ?? ''}/clients/test/callback`,
            name: AdminRouteName.CLIENT_TEST_CALLBACK,
            component: {},
        },
        { path: '/', component: {} },
    ];

    const tokenClient = createFakeClient({ handlers });

    testHTTP.client = tokenClient;

    const mounted = await mountWithAdminContext({ render: () => h(ClientSignInTest, { entity }) }, {
        ...options,
        handlers: { ...emptyScopes, ...handlers },
        routes,
    });

    return { ...mounted, tokenClient };
}

function tokenRequests(client: FakeClient) {
    return client.requests.filter((req) => req.url.includes('token'));
}

function attemptFor(state: string) {
    return {
        clientId: CLIENT_ID,
        state,
        nonce: 'n1',
        verifier: 'v1',
        redirectUri: callbackURI(),
        scopes: ['openid'],
        createdAt: Date.now(),
    };
}

describe('src/record/ClientSignInTest.vue', () => {
    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('enabling adds exactly the callback URI', async () => {
        const { wrapper, httpClient } = await mountTest(buildClient(), { 'POST /clients/:id': (req) => ({ data: buildClient(req.body as Partial<Client>), meta: {} }) });

        toggleSwitch(wrapper, true);
        await flushPromises();

        const update = httpClient.requests.find((req) => req.method === 'POST');

        expect(update?.body).toEqual({ redirectUri: `https://app.example.com/cb,${callbackURI()}` });

        await pickScope(wrapper);
        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeUndefined();
    });

    it('disabling removes only the callback URI', async () => {
        const { wrapper, httpClient } = await mountTest(buildClient({ redirectUri: `https://app.example.com/cb,${callbackURI()}` }), { 'POST /clients/:id': (req) => ({ data: buildClient(req.body as Partial<Client>), meta: {} }) });

        toggleSwitch(wrapper, false);
        await flushPromises();

        const update = httpClient.requests.find((req) => req.method === 'POST');

        expect(update?.body).toEqual({ redirectUri: 'https://app.example.com/cb' });
    });

    it('keeps the switch off for a built-in client and runs nothing', async () => {
        const { wrapper, httpClient } = await mountTest(buildClient({ builtIn: true }));

        expect(wrapper.find('[data-client-test-built-in]').exists()).toBe(true);
        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeDefined();

        toggleSwitch(wrapper, true);
        await flushPromises();

        expect(httpClient.requests.some((req) => req.method === 'POST')).toBe(false);
    });

    it('is disabled when the host has no callback route', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const { wrapper, httpClient } = await mountTest(
            buildClient({ redirectUri: `${window.location.origin}/**` }),
            {},
            { routes: [{ path: '/', component: {} }] },
        );

        expect(wrapper.find('[data-client-test-unavailable]').text()).not.toEqual('');
        expect(wrapper.find('[data-client-test-enable]').findComponent(VCFormSwitch).props('disabled')).toBe(true);

        await pickScope(wrapper);
        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeDefined();

        // neither handler resolves the missing route
        toggleSwitch(wrapper, true);
        wrapper.findAllComponents(VCButton)
            .find((button) => button.attributes('data-client-test-run') !== undefined)!
            .vm.$emit('click');
        await flushPromises();

        expect(httpClient.requests.some((req) => req.method === 'POST')).toBe(false);
        expect(open).not.toHaveBeenCalled();
    });

    it('names a pattern that already accepts the callback', async () => {
        const { wrapper } = await mountTest(buildClient({ redirectUri: `${window.location.origin}/**` }));

        expect(wrapper.find('[data-client-test-covered]').text()).toContain(`${window.location.origin}/**`);

        await pickScope(wrapper);
        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeUndefined();
    });

    it('keeps Start sign-in disabled until a scope is picked', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const { wrapper } = await mountTest(buildClient({ redirectUri: callbackURI() }));

        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeDefined();
        expect(wrapper.find('[data-client-test-scope-required]').exists()).toBe(true);

        await wrapper.find('[data-client-test-run]').trigger('click');
        await flushPromises();
        expect(open).not.toHaveBeenCalled();

        await pickScope(wrapper);

        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeUndefined();
        expect(wrapper.find('[data-client-test-scope-required]').exists()).toBe(false);
    });

    it('starts a run with PKCE, state and nonce and stores the attempt', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const { wrapper } = await mountTest(buildClient({ redirectUri: callbackURI() }));

        await pickScope(wrapper);
        await wrapper.find('[data-client-test-run]').trigger('click');

        // the S256 digest resolves outside the microtask queue
        await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));

        const url = new URL(open.mock.calls[0]![0] as string);
        const state = url.searchParams.get('state')!;

        expect(url.searchParams.get('code_challenge_method')).toEqual('S256');
        expect(url.searchParams.get('redirect_uri')).toEqual(callbackURI());
        expect(url.searchParams.get('nonce')).toBeTruthy();
        expect(readAttempt(state)?.nonce).toEqual(url.searchParams.get('nonce'));
    });

    it('opens a returning test in a modal and drops the marker on close', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        const { wrapper, router } = await mountTest(buildClient({ redirectUri: callbackURI() }), {}, { path: '/?test=s1' });

        expect(document.body.querySelector('[data-client-test-modal]')).not.toBeNull();
        expect(inModal('[data-client-test-result]').text()).toContain('c1');

        wrapper.findComponent(VCModal).vm.$emit('update:open', false);
        await flushPromises();

        expect(router.currentRoute.value.query.test).toBeUndefined();
        expect(document.body.querySelector('[data-client-test-modal]')).toBeNull();
    });

    it('shows no modal without a returning test', async () => {
        const { wrapper } = await mountTest(buildClient({ redirectUri: callbackURI() }));

        expect(wrapper.findComponent(VCModal).props('open')).toBe(false);
        expect(document.body.querySelector('[data-client-test-modal]')).toBeNull();
    });

    it('exchanges the code with the stored verifier and flags a nonce mismatch', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        const { httpClient, tokenClient } = await mountTest(buildClient({ redirectUri: callbackURI() }), {
            'POST /token': () => ({
                access_token: buildToken({ sub: 'u1', scope: 'openid' }),
                id_token: buildToken({ sub: 'u1', nonce: 'other' }),
                token_type: 'Bearer',
            }),
        }, { path: '/?test=s1' });

        await inModal('[data-client-test-exchange]').trigger('click');
        await flushPromises();

        const [exchange] = tokenRequests(tokenClient);

        // never through the console's own client, whose hook would retry as the admin
        expect(tokenRequests(httpClient)).toEqual([]);

        expect(exchange?.body).toMatchObject({
            grant_type: 'authorization_code',
            code: 'c1',
            code_verifier: 'v1',
            client_id: CLIENT_ID,
            redirect_uri: callbackURI(),
        });
        expect(inModal('[data-client-test-token="access_token"]').text()).toContain('u1');
        expect(modalHas('[data-client-test-nonce-mismatch]')).toBe(true);
        expect(readAttempt('s1')).toBeUndefined();
        expect(modalHas('[data-client-test-exchange]')).toBe(false);
    });

    it('lists only the callback fields it received, the error marked', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { error: 'access_denied', errorDescription: 'denied' });

        await mountTest(buildClient({ redirectUri: callbackURI() }), {}, { path: '/?test=s1' });

        const terms = Array.from(document.body.querySelectorAll('[data-client-test-result] dt'))
            .map((element) => element.textContent?.trim());

        expect(terms).toEqual(['error', 'error_description']);

        const error = inModal('[data-client-test-callback-error]');

        expect(error.text()).toEqual('access_denied');
        expect(error.classes()).toContain('text-error');
    });

    it('lists the decoded claims, a non-string one as JSON and an empty one as empty', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        await mountTest(buildClient({ redirectUri: callbackURI() }), {
            'POST /token': () => ({
                access_token: buildToken({
                    sub: 'u1',
                    amr: ['pwd'],
                    acr: '',
                }),
                token_type: 'Bearer',
            }),
        }, { path: '/?test=s1' });

        await inModal('[data-client-test-exchange]').trigger('click');
        await flushPromises();

        const pairs = Array.from(document.body.querySelectorAll('[data-client-test-token="access_token"] dt'))
            .map((term) => [term.textContent?.trim(), term.nextElementSibling?.textContent?.trim()]);

        expect(pairs).toEqual([
            ['sub', 'u1'],
            ['amr', '["pwd"]'],
            ['acr', ''],
        ]);
    });

    it('keeps the code exchange after a client credentials run', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        await mountTest(buildClient({ authMethod: ClientAuthMethod.SECRET, redirectUri: callbackURI() }), { 'POST /token': () => ({ access_token: buildToken({ sub: 'c1' }), token_type: 'Bearer' }) }, { path: '/?test=s1' });

        await inModal('[data-client-test-secret]').setValue('secret');
        await inModal('[data-client-test-client-credentials]').trigger('click');
        await flushPromises();

        expect(modalHas('[data-client-test-token="access_token"]')).toBe(true);
        expect(modalHas('[data-client-test-exchange]')).toBe(true);
    });

    it('offers no secret, exchange or client credentials for a TLS client', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        await mountTest(buildClient({ authMethod: ClientAuthMethod.TLS, redirectUri: callbackURI() }), {}, { path: '/?test=s1' });

        expect(modalHas('[data-client-test-tls]')).toBe(true);
        expect(modalHas('[data-client-test-secret]')).toBe(false);
        expect(modalHas('[data-client-test-exchange]')).toBe(false);
        expect(modalHas('[data-client-test-client-credentials]')).toBe(false);
    });

    it('keeps the attempt when the exchange is refused', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        await mountTest(buildClient({ authMethod: ClientAuthMethod.SECRET, redirectUri: callbackURI() }), {
            'POST /token': () => {
                throw Object.assign(new Error('refused'), { response: { data: { error: 'invalid_client', error_description: 'bad secret' } } });
            },
        }, { path: '/?test=s1' });

        await inModal('[data-client-test-secret]').setValue('wrong');
        await inModal('[data-client-test-exchange]').trigger('click');
        await flushPromises();

        expect(inModal('[data-client-test-error]').text()).toEqual('invalid_client: bad secret');
        expect(readAttempt('s1')).toBeDefined();
    });

    it('calls the base url of the kit client', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        await mountTest(buildClient({ redirectUri: callbackURI() }), {}, { path: '/?test=s1', apiUrl: 'http://api.example' });

        expect(testHTTP.baseURL).toBe('http://api.example');
    });

    it('sends the sign-in to the base url of the kit client and back to the callback under the base', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const { wrapper } = await mountTest(
            buildClient({ redirectUri: callbackURI('/admin') }),
            {},
            { base: '/admin', apiUrl: 'http://api.example' },
        );

        await pickScope(wrapper);
        await wrapper.find('[data-client-test-run]').trigger('click');
        await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1));

        const url = new URL(open.mock.calls[0]![0] as string);

        expect(url.origin).toEqual('http://api.example');
        expect(url.searchParams.get('redirect_uri')).toEqual(callbackURI('/admin'));
    });
});
