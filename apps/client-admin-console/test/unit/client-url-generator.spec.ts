/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { AClientScopes } from '@authup/client-web-components';
import type { Client } from '@authup/core-kit';
import { ScopeName } from '@authup/core-kit';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { defineComponent, h } from 'vue';
import type { AdminConsoleConfig } from '../../src/config.ts';
import { provideAdminConsoleConfig } from '../../src/di.ts';
import UrlGenerator from '../../src/components/record/ClientUrlGenerator.vue';
import { mountPage } from '../utils/index.ts';

const CLIENT_ID = '3f5a1c2e-7d4b-4e8a-9c0f-1a2b3c4d5e6f';
const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';

const now = new Date(0).toISOString();

const client : Client = {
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
    redirectUri: null,
    postLogoutRedirectUri: null,
    backchannelLogoutUri: null,
    grantTypes: null,
    baseUrl: null,
    createdAt: now,
    updatedAt: now,
    realmId: REALM_ID,
    realm: {
        id: REALM_ID,
        name: 'master',
        displayName: null,
        description: null,
        builtIn: true,
        createdAt: now,
        updatedAt: now,
    },
    pathId: null,
    path: null,
    accessPolicyId: null,
    accessPolicy: null,
};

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

            return () => h(UrlGenerator, { entity });
        },
    });
}


const emptyScopes = {
    'GET /client-scopes': () => ({
        data: [],
        meta: {
            total: 0,
            limit: 10,
            offset: 0,
        },
    }),
};

function readGeneratedURL(wrapper: VueWrapper) : URL {
    const { element } = wrapper.find('[data-client-url-generated]');
    const input = element instanceof HTMLInputElement ? element : element.querySelector('input');

    return new URL(input?.value ?? '');
}

const Host = defineComponent({
    setup() {
        const config : AdminConsoleConfig = {
            apiUrl: 'http://fake.test',
            accountConsoleUrl: 'http://fake.test/console/account',
            basePath: '/console/admin',
            clientId: 'admin-console',
            cookiePath: '/',
            cookieSession: false,
            enabled: true,
        };

        provideAdminConsoleConfig(config);

        return () => h(UrlGenerator, { entity: client });
    },
});

describe('src/components/record/ClientUrlGenerator.vue', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('should label a built-in scope with its localized name and keep the raw name beside it', async () => {
        const scopes = [
            {
                id: 'cs-1',
                clientId: CLIENT_ID,
                scopeId: 's-1',
                scope: {
                    id: 's-1',
                    name: ScopeName.OPEN_ID,
                    builtIn: true,
                    displayName: null,
                },
            },
            {
                id: 'cs-2',
                clientId: CLIENT_ID,
                scopeId: 's-2',
                scope: {
                    id: 's-2',
                    name: 'reports',
                    builtIn: false,
                    displayName: null,
                },
            },
        ];

        const { wrapper } = await mountPage('/', {
            'GET /client-scopes': () => ({
                data: scopes,
                meta: {
                    total: scopes.length,
                    limit: 10,
                    offset: 0,
                },
            }),
        }, [{ path: '/', component: Host }]);

        const labels = wrapper.findComponent(AClientScopes).findAll('label');

        expect(labels).toHaveLength(2);
        expect(labels[0].find('small').text()).toEqual(ScopeName.OPEN_ID);
        expect(labels[0].text()).toEqual(`OpenID sign-in ${ScopeName.OPEN_ID}`);
        expect(labels[1].text()).toEqual('reports');
    });
    it('should suggest the literal redirect URIs and start with the first', async () => {
        const { wrapper } = await mountPage('/', emptyScopes, [{
            path: '/',
            component: hostFor({ ...client, redirectUri: 'https://app.example.com/**,https://app.example.com/cb,https://other.example.com/cb' }),
        }]);

        const suggestions = wrapper.findAll('[data-client-url-redirect-suggestions] option').map((el) => el.attributes('value'));

        expect(suggestions).toEqual(['https://app.example.com/cb', 'https://other.example.com/cb']);

        expect(Object.fromEntries(readGeneratedURL(wrapper).searchParams)).toEqual({
            client_id: CLIENT_ID,
            response_type: 'code',
            redirect_uri: 'https://app.example.com/cb',
        });
        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(false);
    });

    it('should take a typed redirect URI that a registered pattern accepts', async () => {
        const { wrapper } = await mountPage('/', emptyScopes, [{
            path: '/',
            component: hostFor({
                ...client,
                builtIn: true,
                redirectUri: 'http://localhost:3000/**,http://localhost:4000/**',
            }),
        }]);

        expect(readGeneratedURL(wrapper).searchParams.has('redirect_uri')).toBe(false);

        await wrapper.find('[data-client-url-redirect-uri] input').setValue('http://localhost:4000/callback');

        expect(readGeneratedURL(wrapper).searchParams.get('redirect_uri')).toEqual('http://localhost:4000/callback');
        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(false);
        // the hint interpolates asynchronously
        await vi.waitFor(() => expect(wrapper.find('[data-client-url-redirect-matched]').text()).toEqual('Accepted by http://localhost:4000/**'));
        expect(wrapper.find('[data-client-url-redirect-uri] input').attributes('aria-invalid')).toBeUndefined();
    });

    it('should warn about a redirect URI no registered entry accepts, and still build the URL', async () => {
        const { wrapper } = await mountPage('/', emptyScopes, [{
            path: '/',
            component: hostFor({ ...client, redirectUri: 'http://localhost:3000/**' }),
        }]);

        await wrapper.find('[data-client-url-redirect-uri] input').setValue('https://evil.example.com/cb');

        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(true);
        expect(wrapper.find('[data-client-url-redirect-matched]').exists()).toBe(false);
        expect(wrapper.find('[data-client-url-redirect-uri] input').attributes('aria-invalid')).toEqual('true');
        expect(readGeneratedURL(wrapper).searchParams.get('redirect_uri')).toEqual('https://evil.example.com/cb');
    });

    it('should build a URL without a redirect URI when the field is empty', async () => {
        const { wrapper } = await mountPage('/', emptyScopes, [{ path: '/', component: hostFor(client) }]);

        expect(readGeneratedURL(wrapper).searchParams.has('redirect_uri')).toBe(false);
        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(false);
    });

    it('should copy the generated URL', async () => {
        const writeText = vi.fn(async () => undefined);

        vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

        const { wrapper } = await mountPage('/', emptyScopes, [{
            path: '/',
            component: hostFor({ ...client, redirectUri: 'https://app.example.com/cb' }),
        }]);

        await wrapper.find('[data-client-url-copy]').trigger('click');
        await flushPromises();

        expect(writeText).toHaveBeenCalledWith(readGeneratedURL(wrapper).href);
        expect(wrapper.find('[data-client-url-copy]').text()).toEqual('Copied');
    });
});
