/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Nuxt, RuntimeConfigSchema } from '@nuxt/schema';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { addServerHandler, addTemplate, updateRuntimeConfig } from '@nuxt/kit';
import module from '../../src/module';

vi.mock('@nuxt/kit', () => ({
    addServerHandler: vi.fn(),
    defineNuxtModule: (definition: { setup: unknown }) => definition.setup,
    installModule: vi.fn(),
    addPlugin: vi.fn(),
    addRouteMiddleware: vi.fn(),
    addTemplate: vi.fn(() => ({ dst: '' })),
    createResolver: () => ({ resolve: (path: string) => path }),
    updateRuntimeConfig: vi.fn(),
}));

type NuxtStub = {
    options: {
        build: { transpile: string[] },
        runtimeConfig: Record<string, unknown> & { public: Record<string, unknown> },
        alias: Record<string, string>,
        ssr?: boolean,
    },
    hook: ReturnType<typeof vi.fn>,
};

function createNuxt(runtimeConfig: Record<string, unknown> = {}) : NuxtStub {
    return {
        options: {
            build: { transpile: [] },
            runtimeConfig: { public: {}, ...runtimeConfig },
            alias: {},
        },
        hook: vi.fn(),
    };
}

type SchemaMap = Record<string, RuntimeConfigSchema<string | undefined>>;

type RuntimeConfigUpdate = {
    public: { authup: SchemaMap },
    authup: SchemaMap,
};

function readUpdate() : RuntimeConfigUpdate {
    const [update] = vi.mocked(updateRuntimeConfig).mock.lastCall ?? [];

    return update as RuntimeConfigUpdate;
}

function readDefault(schema: RuntimeConfigSchema<string | undefined> | undefined) : unknown {
    const result = schema?.['~standard'].validate(undefined);

    if (!result || result instanceof Promise || result.issues) {
        throw new Error('The schema accepts no missing value.');
    }

    return result.value;
}

function readOptionsTemplate() : string | undefined {
    for (const [template] of vi.mocked(addTemplate).mock.calls) {
        if (
            typeof template === 'object' &&
            template.filename === 'authup-options.mjs' &&
            typeof template.getContents === 'function'
        ) {
            return `${template.getContents({
                nuxt: {} as Nuxt,
                app: {} as never,
                options: {},
            })}`;
        }
    }

    return undefined;
}

describe('module', () => {
    it.each([
        [undefined, 'true'],
        [true, 'true'],
        [false, 'false'],
    ])('hands the runtime the ssr setting of the app (%s)', async (ssr, expected) => {
        vi.mocked(addTemplate).mockClear();

        const nuxt = createNuxt();

        nuxt.options.ssr = ssr;

        await module({}, nuxt as unknown as Nuxt);

        expect(readOptionsTemplate()).toEqual(`export const ssr = ${expected};\n`);
    });

    it('registers a schema per public option, serverApiURL only in the private namespace', async () => {
        await module(
            { apiURL: 'https://auth.example.com', serverApiURL: 'http://core:3000' },
            createNuxt() as unknown as Nuxt,
        );

        const update = readUpdate();

        expect(Object.keys(update.public.authup).sort()).toEqual([
            'apiURL',
            'apiURLRuntimeKey',
            'cookieDomain',
            'cookieDomainRuntimeKey',
            'cookiePrefix',
            'homeRoute',
            'loginRoute',
            'retry',
            'timeout',
        ]);
        expect(Object.keys(update.authup)).toEqual(['serverApiURL']);

        expect(readDefault(update.public.authup.apiURL)).toEqual('https://auth.example.com');
        expect(readDefault(update.public.authup.cookiePrefix)).toBeUndefined();
        expect(readDefault(update.authup.serverApiURL)).toEqual('http://core:3000');
    });

    it('defaults serverApiURL to empty without the option so the environment can fill it', async () => {
        await module({ apiURL: 'https://auth.example.com' }, createNuxt() as unknown as Nuxt);

        expect(readDefault(readUpdate().authup.serverApiURL)).toEqual('');
    });

    it('refuses a value of the host runtime config the schema rejects', async () => {
        const nuxt = createNuxt({ public: { authup: { cookiePrefix: 'flame:' } } });

        await expect(module({}, nuxt as unknown as Nuxt)).rejects.toThrow('runtimeConfig.public.authup.cookiePrefix');
    });

    it('registers the server middleware that defers a render needing a refresh', async () => {
        await module({}, createNuxt() as unknown as Nuxt);

        expect(addServerHandler).toHaveBeenCalledWith({
            // the builder-agnostic `nuxt/server` API: nitro 2, nitro 3 and the
            // vite server builder all run it
            handler: { nuxt: './runtime/server/middleware/render-defer' },
            middleware: true,
        });
    });
});
