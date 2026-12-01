/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import { VCFormSelect, VCFormSwitch } from '@vuecs/forms';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { AdminConsoleConfig } from '../../src/config.ts';
import { provideAdminConsoleConfig } from '../../src/di.ts';
import ClientSignInTest from '../../src/components/record/ClientSignInTest.vue';
import CallbackPage from '../../src/pages/clients/test/callback.vue';
import {
    CLIENT_TEST_CALLBACK_PATH,
    readAttempt,
    readResult,
    saveAttempt,
    saveResult,
} from '../../src/components/record/client-test/index.ts';
import { mountPage } from '../utils/index.ts';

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

const config : AdminConsoleConfig = {
    apiUrl: 'http://fake.test',
    accountConsoleUrl: 'http://fake.test/console/account',
    basePath: '/console/admin',
    clientId: 'admin-console',
    cookiePath: '/',
    cookieSession: false,
    enabled: true,
};

function hostFor(entity: Client) {
    return defineComponent({
        setup() {
            provideAdminConsoleConfig(config);

            return () => h(ClientSignInTest, { entity });
        },
    });
}

const emptyScopes : FakeHandlerMap = {
    'GET /client-scopes': () => ({
        data: [],
        meta: {
            total: 0,
            limit: 10,
            offset: 0,
        },
    }),
};

function toggleSwitch(wrapper: VueWrapper, value: boolean) {
    wrapper.find('[data-client-test-enable]').findComponent(VCFormSwitch).vm.$emit('update:modelValue', value);
}

function readAuthorizeURL(wrapper: VueWrapper) : URL {
    const { element } = wrapper.find('[data-client-test-authorize-url]');
    const input = element instanceof HTMLInputElement ? element : element.querySelector('input');

    return new URL(input?.value ?? '');
}

const callbackURI = () => new URL(CLIENT_TEST_CALLBACK_PATH, window.location.origin).href;

async function mountTest(entity: Client, handlers: FakeHandlerMap = {}, path = '/') {
    const routes : RouteRecordRaw[] = [
        { path: CLIENT_TEST_CALLBACK_PATH, component: CallbackPage },
        { path: '/clients/:id/security/sign-in-test', component: hostFor(entity) },
        { path: '/', component: hostFor(entity) },
    ];

    return mountPage(path, { ...emptyScopes, ...handlers }, routes);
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

describe('src/components/record/ClientSignInTest.vue', () => {
    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('enabling adds exactly the callback URI', async () => {
        const { wrapper, httpClient } = await mountTest(buildClient(), { 'POST /clients/:id': (req) => ({ data: buildClient(req.body as Partial<Client>), meta: {} }) });

        toggleSwitch(wrapper, true);
        await flushPromises();

        const update = httpClient.requests.find((req) => req.method === 'POST');

        expect(update?.body).toEqual({ redirectUri: `https://app.example.com/cb,${callbackURI()}` });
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

    it('names a pattern that already accepts the callback', async () => {
        const { wrapper } = await mountTest(buildClient({ redirectUri: `${window.location.origin}/**` }));

        expect(wrapper.find('[data-client-test-covered]').text()).toContain(`${window.location.origin}/**`);
        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeUndefined();
    });

    it('starts a run with PKCE, state and nonce and stores the attempt', async () => {
        const open = vi.spyOn(window, 'open').mockImplementation(() => null);
        const { wrapper } = await mountTest(buildClient({ redirectUri: callbackURI() }));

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

    it('builds a live link for a registered redirect URI, without state or PKCE', async () => {
        const { wrapper } = await mountTest(buildClient({ redirectUri: 'https://app.example.com/**,https://app.example.com/cb' }));

        const options = (wrapper.find('[data-client-test-redirect-uri]').findComponent(VCFormSelect).props('options') as { value: string }[]).map((entry) => entry.value);

        expect(options).toEqual(['https://app.example.com/cb']);

        const url = readAuthorizeURL(wrapper);

        expect(url.searchParams.get('redirect_uri')).toEqual('https://app.example.com/cb');
        expect(url.searchParams.has('state')).toBe(false);
        expect(url.searchParams.has('code_challenge')).toBe(false);
        expect(wrapper.find('[data-client-test-run]').attributes('disabled')).toBeDefined();
        expect(wrapper.find('[data-client-test-run-hint]').exists()).toBe(true);
    });

    it('picks the callback once testing is enabled', async () => {
        const { wrapper } = await mountTest(buildClient(), { 'POST /clients/:id': (req) => ({ data: buildClient(req.body as Partial<Client>), meta: {} }) });

        toggleSwitch(wrapper, true);
        await flushPromises();

        expect(readAuthorizeURL(wrapper).searchParams.get('redirect_uri')).toEqual(callbackURI());
        expect(wrapper.find('[data-client-test-run-hint]').exists()).toBe(false);
    });

    it('copies the live link', async () => {
        const writeText = vi.fn(async () => undefined);

        vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

        const { wrapper } = await mountTest(buildClient());

        await wrapper.find('[data-client-test-copy]').trigger('click');
        await flushPromises();

        expect(writeText).toHaveBeenCalledWith(expect.stringContaining('redirect_uri=https%3A%2F%2Fapp.example.com%2Fcb'));
        expect(wrapper.find('[data-client-test-copy]').text()).toEqual('Copied');

        vi.unstubAllGlobals();
    });

    it('refuses a callback for an unknown state', async () => {
        const { wrapper, router } = await mountTest(buildClient(), {}, `${CLIENT_TEST_CALLBACK_PATH}?state=unknown&code=c1`);

        expect(wrapper.find('[data-client-test-callback-refused]').exists()).toBe(true);
        expect(router.currentRoute.value.path).toEqual(CLIENT_TEST_CALLBACK_PATH);
        expect(readResult('unknown')).toBeUndefined();
    });

    it('hands a known callback to the client security tab', async () => {
        saveAttempt(attemptFor('s1'));

        const { router } = await mountTest(buildClient(), {}, `${CLIENT_TEST_CALLBACK_PATH}?state=s1&code=c1`);

        await flushPromises();

        expect(router.currentRoute.value.path).toEqual(`/clients/${CLIENT_ID}/security/sign-in-test`);
        expect(router.currentRoute.value.query.test).toEqual('s1');
        expect(readResult('s1')).toEqual({ code: 'c1' });
    });

    it('exchanges the code with the stored verifier and flags a nonce mismatch', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        const { wrapper, httpClient } = await mountTest(buildClient({ redirectUri: callbackURI() }), {
            'POST /token': () => ({
                access_token: buildToken({ sub: 'u1', scope: 'openid' }),
                id_token: buildToken({ sub: 'u1', nonce: 'other' }),
                token_type: 'Bearer',
            }),
        }, '/?test=s1');

        await wrapper.find('[data-client-test-exchange]').trigger('click');
        await flushPromises();

        const exchange = httpClient.requests.find((req) => req.url.includes('token'));

        expect(exchange?.body).toMatchObject({
            grant_type: 'authorization_code',
            code: 'c1',
            code_verifier: 'v1',
            client_id: CLIENT_ID,
            redirect_uri: callbackURI(),
        });
        expect(wrapper.find('[data-client-test-token="access_token"]').text()).toContain('u1');
        expect(wrapper.find('[data-client-test-nonce-mismatch]').exists()).toBe(true);
        expect(readAttempt('s1')).toBeUndefined();
        expect(wrapper.find('[data-client-test-exchange]').exists()).toBe(false);
    });

    it('keeps the code exchange after a client credentials run', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        const { wrapper } = await mountTest(buildClient({ authMethod: 'client_secret_basic' as Client['authMethod'], redirectUri: callbackURI() }), {
            'POST /token': () => ({ access_token: buildToken({ sub: 'c1' }), token_type: 'Bearer' }),
        }, '/?test=s1');

        await wrapper.find('[data-client-test-secret]').setValue('secret');
        await wrapper.find('[data-client-test-client-credentials]').trigger('click');
        await flushPromises();

        expect(wrapper.find('[data-client-test-token="access_token"]').exists()).toBe(true);
        expect(wrapper.find('[data-client-test-exchange]').exists()).toBe(true);
    });

    it('keeps the attempt when the exchange is refused', async () => {
        saveAttempt(attemptFor('s1'));
        saveResult('s1', { code: 'c1' });

        const { wrapper } = await mountTest(buildClient({ authMethod: 'client_secret_basic' as Client['authMethod'], redirectUri: callbackURI() }), {
            'POST /token': () => {
                throw Object.assign(new Error('refused'), { response: { data: { error: 'invalid_client', error_description: 'bad secret' } } });
            },
        }, '/?test=s1');

        await wrapper.find('[data-client-test-secret]').setValue('wrong');
        await wrapper.find('[data-client-test-exchange]').trigger('click');
        await flushPromises();

        expect(wrapper.find('[data-client-test-error]').text()).toEqual('invalid_client: bad secret');
        expect(readAttempt('s1')).toBeDefined();
    });
});
