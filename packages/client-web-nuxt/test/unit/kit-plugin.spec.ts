/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const state = vi.hoisted(() => ({
    installOptions: undefined as Record<string, unknown> | undefined,
    requestURL: 'http://localhost:3000/',
    publicOptions: {} as Record<string, unknown>,
    cookieNames: [] as string[],
    httpClient: () => ({}) as never,
    payload: {} as Record<string, unknown>,
    hydrationHooks: [] as (() => void)[],
}));

vi.mock('../../src/runtime/helpers/http-client', () => ({
    buildHTTPClientOptions: () => ({
        baseURL: 'https://auth.example.com',
        httpClient: state.httpClient,
    }),
}));

vi.mock('@authup/client-web-kit', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    install: (_app: unknown, options: Record<string, unknown>) => {
        state.installOptions = options;
    },
}));

vi.mock('#imports', () => ({
    defineNuxtPlugin: (definition: unknown) => definition,
    tryUseNuxtApp: () => ({}),
    useCookie: (name: string) => {
        state.cookieNames.push(name);

        return { value: undefined };
    },
    useRequestURL: () => new URL(state.requestURL),
    useRuntimeConfig: () => ({ public: { authup: state.publicOptions } }),
}));

async function runPlugin(requestURL: string) {
    state.requestURL = requestURL;

    const plugin = (await import('../../src/runtime/plugins/kit')).default as unknown as {
        setup: (ctx: unknown) => void
    };

    plugin.setup({
        vueApp: {},
        $pinia: {},
        payload: { data: {}, ...state.payload },
        hooks: {
            hookOnce: (name: string, callback: () => void) => {
                if (name === 'app:suspense:resolve') {
                    state.hydrationHooks.push(callback);
                }
            },
        },
    });

    return state.installOptions;
}

describe('runtime/plugins/kit', () => {
    beforeEach(() => {
        state.installOptions = undefined;
        state.publicOptions = {};
        state.cookieNames = [];
        state.payload = {};
        state.hydrationHooks = [];
    });

    it('leaves the cookie prefix to the kit instead of applying it a second time', async () => {
        state.publicOptions = { cookiePrefix: 'flame_', ssr: true };

        const options = await runPlugin('https://app.example.com/users');
        const cookieGet = options?.cookieGet as (key: string) => unknown;

        // the kit calls with the name it already prefixed
        cookieGet('flame_access_token');

        expect(options?.cookiePrefix).toEqual('flame_');
        expect(state.cookieNames).toEqual(['flame_access_token']);
    });

    it('forwards the timeout and the retry mode', async () => {
        state.publicOptions = {
            timeout: 5000,
            retry: 'none',
        };

        const options = await runPlugin('https://app.example.com/users');

        expect(options).toMatchObject({
            timeout: 5000,
            retry: false,
        });
    });

    it.each([true, false])('hands the kit the configured ssr setting (%s)', async (ssr) => {
        state.publicOptions = { ssr };
        state.payload = { serverRendered: !ssr };

        const options = await runPlugin('https://app.example.com/users');

        expect(options?.ssr).toBe(ssr);
    });

    it.each([true, false])('reads the ssr setting off the response without a configured one (%s)', async (serverRendered) => {
        state.payload = { serverRendered };

        const options = await runPlugin('https://app.example.com/users');

        expect(options?.ssr).toBe(serverRendered);
    });

    it('reports the hydration once the root suspense resolved', async () => {
        const options = await runPlugin('https://app.example.com/users');
        const onHydrated = options?.onHydrated as (callback: () => void) => void;
        const callback = vi.fn();

        onHydrated(callback);

        expect(callback).not.toHaveBeenCalled();
        expect(state.hydrationHooks).toEqual([callback]);
    });

    it('marks the store cookies secure for an https request', async () => {
        const options = await runPlugin('https://app.example.com/users');

        expect(options?.cookieSecure).toBe(true);
    });

    it('hands the kit the client function', async () => {
        const options = await runPlugin('https://app.example.com/users');

        expect(options?.baseURL).toEqual('https://auth.example.com');
        expect(options?.httpClient).toBe(state.httpClient);
    });

    it('leaves the store cookies non-secure for a plain http request', async () => {
        const options = await runPlugin('http://localhost:3000/users');

        expect(options?.cookieSecure).toBe(false);
    });
});
