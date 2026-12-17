/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import { ScopeName } from '@authup/core-kit';
import type { FakeHandlerMap } from '@authup/core-http-kit/testing';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises } from '@vue/test-utils';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { AClientScopes, AClientUrlGenerator } from '../../../../src/index.ts';
import { mountKitComponent } from '../../../utils/index.ts';

const CLIENT_ID = '3f5a1c2e-7d4b-4e8a-9c0f-1a2b3c4d5e6f';
const REALM_ID = '5cb2b3fa-6a3a-4f1e-9a4f-2d1f6a1b0c11';

const now = new Date(0).toISOString();

const client = {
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
    pathId: null,
    path: null,
    accessPolicyId: null,
    accessPolicy: null,
} as unknown as Client;

const EMPTY_SCOPES : FakeHandlerMap = {
    'GET /client-scopes': () => ({
        data: [],
        meta: {
            total: 0,
            limit: 10,
            offset: 0,
        },
    }),
};

const mounted : { unmount: () => void }[] = [];

afterEach(() => {
    for (const wrapper of mounted.splice(0)) {
        wrapper.unmount();
    }

    vi.unstubAllGlobals();
});

async function mountGenerator(props: { entity: Client, apiUrl?: string }, handlers: FakeHandlerMap = EMPTY_SCOPES) {
    const result = mountKitComponent(AClientUrlGenerator, props, handlers, {}, { stubs: { VCIcon: true } });

    mounted.push(result.wrapper);

    await flushPromises();
    await flushPromises();

    return result;
}

function readGeneratedURL(wrapper: VueWrapper) : URL {
    const { element } = wrapper.find('[data-client-url-generated]');
    const input = element instanceof HTMLInputElement ? element : element.querySelector('input');

    return new URL(input?.value ?? '');
}

describe('AClientUrlGenerator', () => {
    it('should build the authorize URL on the base URL of the injected client', async () => {
        const { wrapper } = await mountGenerator({ entity: client });

        const url = readGeneratedURL(wrapper);

        expect(`${url.origin}${url.pathname}`).toEqual('http://fake.test/authorize');
    });

    it('should build the authorize URL on an explicit apiUrl', async () => {
        const { wrapper } = await mountGenerator({ entity: client, apiUrl: 'https://auth.example.com/api' });

        const url = readGeneratedURL(wrapper);

        expect(`${url.origin}${url.pathname}`).toEqual('https://auth.example.com/api/authorize');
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

        const { wrapper } = await mountGenerator({ entity: client }, {
            'GET /client-scopes': () => ({
                data: scopes,
                meta: {
                    total: scopes.length,
                    limit: 10,
                    offset: 0,
                },
            }),
        });

        await vi.waitFor(() => expect(wrapper.findComponent(AClientScopes).findAll('label')).toHaveLength(2));

        const labels = wrapper.findComponent(AClientScopes).findAll('label');

        expect(labels[0]!.find('small').text()).toEqual(ScopeName.OPEN_ID);
        expect(labels[0]!.text()).toEqual(`OpenID sign-in ${ScopeName.OPEN_ID}`);
        expect(labels[1]!.text()).toEqual('reports');
    });

    it('should suggest the literal redirect URIs and start with the first', async () => {
        const { wrapper } = await mountGenerator({ entity: { ...client, redirectUri: 'https://app.example.com/**,https://app.example.com/cb,https://other.example.com/cb' } });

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
        const { wrapper } = await mountGenerator({
            entity: {
                ...client,
                builtIn: true,
                redirectUri: 'http://localhost:3000/**,http://localhost:4000/**',
            },
        });

        expect(readGeneratedURL(wrapper).searchParams.has('redirect_uri')).toBe(false);

        await wrapper.find('[data-client-url-redirect-uri] input').setValue('http://localhost:4000/callback');

        expect(readGeneratedURL(wrapper).searchParams.get('redirect_uri')).toEqual('http://localhost:4000/callback');
        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(false);
        // the hint interpolates asynchronously
        await vi.waitFor(() => expect(wrapper.find('[data-client-url-redirect-matched]').text()).toEqual('Accepted by http://localhost:4000/**'));
        expect(wrapper.find('[data-client-url-redirect-uri] input').attributes('aria-invalid')).toBeUndefined();
    });

    it('should warn about a redirect URI no registered entry accepts, and still build the URL', async () => {
        const { wrapper } = await mountGenerator({ entity: { ...client, redirectUri: 'http://localhost:3000/**' } });

        await wrapper.find('[data-client-url-redirect-uri] input').setValue('https://evil.example.com/cb');

        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(true);
        expect(wrapper.find('[data-client-url-redirect-matched]').exists()).toBe(false);
        expect(wrapper.find('[data-client-url-redirect-uri] input').attributes('aria-invalid')).toEqual('true');
        expect(readGeneratedURL(wrapper).searchParams.get('redirect_uri')).toEqual('https://evil.example.com/cb');
    });

    it('should build a URL without a redirect URI when the field is empty', async () => {
        const { wrapper } = await mountGenerator({ entity: client });

        expect(readGeneratedURL(wrapper).searchParams.has('redirect_uri')).toBe(false);
        expect(wrapper.find('[data-client-url-redirect-unmatched]').exists()).toBe(false);
    });

    it('should take whole seconds as max_age only', async () => {
        const { wrapper } = await mountGenerator({ entity: client });
        const input = wrapper.get('input[type="number"]');
        const maxAgeOf = async (value: string) => {
            await input.setValue(value);

            return readGeneratedURL(wrapper).searchParams.get('max_age');
        };

        expect(await maxAgeOf('0')).toEqual('0');
        expect(await maxAgeOf('1e1')).toEqual('10');
        expect(await maxAgeOf('1.5')).toBeNull();
        expect(await maxAgeOf('-1')).toBeNull();
        expect(await maxAgeOf('9007199254740993')).toBeNull();
        expect(await maxAgeOf('')).toBeNull();
    });

    it('should copy the generated URL', async () => {
        const writeText = vi.fn(async () => undefined);

        vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

        const { wrapper } = await mountGenerator({ entity: { ...client, redirectUri: 'https://app.example.com/cb' } });

        await wrapper.find('[data-client-url-copy]').trigger('click');
        await flushPromises();

        expect(writeText).toHaveBeenCalledWith(readGeneratedURL(wrapper).href);
        expect(wrapper.find('[data-client-url-copy]').text()).toEqual('Copied');
    });
});
