/*
 * Copyright (c) 2024-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    addPlugin,
    addRouteMiddleware,
    addServerHandler,
    addTemplate,
    createResolver,
    defineNuxtModule,
    installModule,
    updateRuntimeConfig,
} from '@nuxt/kit';
import './declare';
import { fileURLToPath } from 'node:url';
import {
    PUBLIC_RUNTIME_OPTIONS_SCHEMAS,
    SERVER_RUNTIME_OPTIONS_SCHEMAS,
    assertRuntimeOptions,
    buildRuntimeConfigSchemas,
} from './schema';
import type { ModuleOptions } from './types';

export default defineNuxtModule<ModuleOptions>({
    meta: {
        name: '@authup/client-web-nuxt',
        configKey: 'authup',
    },
    defaults: {},
    async setup(options, nuxt) {
        await installModule('@pinia/nuxt');

        const runtimeDir = fileURLToPath(new URL('./runtime', import.meta.url));

        nuxt.options.build.transpile.push(runtimeDir);

        const resolver = createResolver(import.meta.url);

        // `serverApiURL` is the one server-only key and goes to the private
        // namespace: the public one is serialized into every rendered page.
        // Every key carries a schema (Nuxt >= 4.7), so an environment override
        // reaches it even when unset (NUXT_AUTHUP_SERVER_API_URL included) and
        // keeps the type of its option: a string is never parsed into an
        // object, array or number. A value or schema
        // the host set at the same path wins over the module option.
        const { serverApiURL, ...publicOptions } = options;

        await updateRuntimeConfig({
            public: { authup: buildRuntimeConfigSchemas(PUBLIC_RUNTIME_OPTIONS_SCHEMAS, publicOptions) },
            authup: buildRuntimeConfigSchemas(SERVER_RUNTIME_OPTIONS_SCHEMAS, { serverApiURL: serverApiURL ?? '' }),
        });

        assertRuntimeOptions(
            'runtimeConfig.public.authup',
            PUBLIC_RUNTIME_OPTIONS_SCHEMAS,
            nuxt.options.runtimeConfig.public?.authup,
        );
        assertRuntimeOptions(
            'runtimeConfig.authup',
            SERVER_RUNTIME_OPTIONS_SCHEMAS,
            nuxt.options.runtimeConfig.authup,
        );

        nuxt.options.alias['#authup/nuxt'] = resolver.resolve('./runtime/exports');

        const template = addTemplate({
            filename: 'types/authup-nuxt.d.ts',
            getContents: () => [
                'declare module \'#authup/nuxt\' {',
                `  const RouteMetaKey: typeof import('${resolver.resolve('./runtime/exports')}').RouteMetaKey`,
                '}',
            ].join('\n'),
        });

        // What the kit stores where follows from whether a server renders the
        // app. Not runtime config: it is the app's own `ssr` and must not
        // differ between the build and the environment.
        addTemplate({
            filename: 'authup-options.mjs',
            getContents: () => `export const ssr = ${nuxt.options.ssr !== false};\n`,
        });

        nuxt.hook('prepare:types', async (options) => {
            options.references.push({ path: template.dst });
        });

        addPlugin(resolver.resolve('./runtime/plugins/kit'));
        addPlugin(resolver.resolve('./runtime/plugins/session-expiry'));
        addPlugin(resolver.resolve('./runtime/plugins/root'));

        addRouteMiddleware({
            name: 'authup',
            path: resolver.resolve('./runtime/middleware/00.root'),
            global: true,
        });

        // A request only a token refresh could serve renders client-only: the
        // server never refreshes (#3925), the browser does it under its
        // cross-tab lock.
        addServerHandler({
            handler: { nuxt: resolver.resolve('./runtime/server/middleware/render-defer') },
            middleware: true,
        });
    },
});

