/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { fileURLToPath } from 'node:url';
import { loadNuxt } from '@nuxt/kit';
import { resolveRuntimeConfig } from '@nuxt/kit/internal';
import type { Nuxt } from '@nuxt/schema';
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';
import module from '../../src/module';
import type { ModuleOptions } from '../../src/types';

const ROOT_DIR = fileURLToPath(new URL('../fixtures/basic', import.meta.url));

const ENV_KEYS = [
    'NUXT_PUBLIC_AUTHUP_API_URL',
    'NUXT_PUBLIC_AUTHUP_COOKIE_PREFIX',
    'NUXT_PUBLIC_AUTHUP_TIMEOUT',
    'NUXT_PUBLIC_AUTHUP_RETRY',
    'NUXT_PUBLIC_AUTHUP_USER_STORAGE',
    'NUXT_AUTHUP_SERVER_API_URL',
];

let instance : Nuxt | undefined;

async function boot(
    options: ModuleOptions,
    runtimeConfig: Record<string, unknown> = {},
) : Promise<Nuxt> {
    instance = await loadNuxt({
        cwd: ROOT_DIR,
        dev: false,
        overrides: {
            telemetry: false,
            runtimeConfig,
            modules: [[module, options]],
        },
    });

    return instance;
}

/**
 * The runtime config as the server resolves it at startup: environment
 * applied through the registered schemas, plus the issues that would be
 * reported for it.
 */
function resolve(nuxt: Nuxt, env: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(env)) {
        process.env[key] = value;
    }

    try {
        return resolveRuntimeConfig(nuxt);
    } finally {
        for (const key of Object.keys(env)) {
            delete process.env[key];
        }
    }
}

describe('runtime config (nuxt)', () => {
    afterEach(async () => {
        for (const key of ENV_KEYS) {
            delete process.env[key];
        }

        await instance?.close();
        instance = undefined;
    });

    it('keeps serverApiURL out of the public runtime config', async () => {
        const nuxt = await boot({
            apiURL: 'https://auth.example.com',
            serverApiURL: 'http://core:3000',
            cookiePrefix: 'flame_',
        });

        const { config, issues } = resolve(nuxt);

        expect(issues).toEqual([]);
        expect(config.public.authup).toEqual({
            apiURL: 'https://auth.example.com',
            cookiePrefix: 'flame_',
        });
        expect(config.authup).toEqual({ serverApiURL: 'http://core:3000' });
    });

    it('declares serverApiURL empty without a module option', async () => {
        const nuxt = await boot({});

        const { config } = resolve(nuxt);

        expect(config.public.authup).toEqual({});
        expect(config.authup).toEqual({ serverApiURL: '' });
    });

    it('lets a value of the host runtime config win over the module option', async () => {
        const nuxt = await boot(
            { apiURL: 'https://module.example.com', serverApiURL: 'http://core:3000' },
            {
                authup: { serverApiURL: 'http://mine:3000' },
                public: { authup: { apiURL: 'https://host.example.com' } },
            },
        );

        const { config } = resolve(nuxt);

        expect(config.public.authup).toEqual({ apiURL: 'https://host.example.com' });
        expect(config.authup).toEqual({ serverApiURL: 'http://mine:3000' });
    });

    it('applies an environment override to an option the config does not carry', async () => {
        const nuxt = await boot({});

        const { config, issues } = resolve(nuxt, {
            NUXT_PUBLIC_AUTHUP_API_URL: 'https://env.example.com',
            NUXT_PUBLIC_AUTHUP_COOKIE_PREFIX: 'env_',
            NUXT_AUTHUP_SERVER_API_URL: 'http://env:3000',
        });

        expect(issues).toEqual([]);
        expect(config.public.authup).toEqual({
            apiURL: 'https://env.example.com',
            cookiePrefix: 'env_',
        });
        expect(config.authup).toEqual({ serverApiURL: 'http://env:3000' });
    });

    it('applies an environment override to the timeout, the retry mode and the user storage in their own type', async () => {
        const nuxt = await boot({ timeout: 10000 });

        const { config, issues } = resolve(nuxt, {
            NUXT_PUBLIC_AUTHUP_TIMEOUT: '5000',
            NUXT_PUBLIC_AUTHUP_RETRY: 'safe',
            NUXT_PUBLIC_AUTHUP_USER_STORAGE: 'true',
        });

        expect(issues).toEqual([]);
        expect(config.public.authup).toEqual({
            timeout: 5000,
            retry: 'safe',
            userStorage: true,
        });
    });

    it('never parses an environment override into an object, array or number', async () => {
        const nuxt = await boot({ cookiePrefix: 'flame_', serverApiURL: 'http://core:3000' });

        const { config, issues } = resolve(nuxt, {
            NUXT_PUBLIC_AUTHUP_API_URL: '123',
            NUXT_PUBLIC_AUTHUP_COOKIE_PREFIX: '{"a":1}',
            NUXT_AUTHUP_SERVER_API_URL: '["http://a"]',
        });

        expect(issues).toEqual([]);
        expect(config.public.authup).toEqual({
            apiURL: '123',
            cookiePrefix: '{"a":1}',
        });
        expect(config.authup).toEqual({ serverApiURL: '["http://a"]' });
    });

    it('refuses an invalid module option at build time', async () => {
        await expect(boot({ cookiePrefix: 'flame:' })).rejects.toThrow('runtimeConfig.public.authup.cookiePrefix');
        await expect(boot({ apiURL: 'ftp://auth.example.com' })).rejects.toThrow('runtimeConfig.public.authup.apiURL');
        await expect(boot({ serverApiURL: 'core:3000' })).rejects.toThrow('runtimeConfig.authup.serverApiURL');
        await expect(boot({ timeout: -1 })).rejects.toThrow('runtimeConfig.public.authup.timeout');
    });

    it('refuses an invalid value of the host runtime config at build time', async () => {
        await expect(boot({}, { public: { authup: { cookiePrefix: 'a b' } } }))
            .rejects.toThrow('runtimeConfig.public.authup.cookiePrefix');
    });
});
