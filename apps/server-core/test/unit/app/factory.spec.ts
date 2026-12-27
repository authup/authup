/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createNoopLogger } from '@authup/server-kit';
import type { Logger } from '@authup/server-kit';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { ModuleStatus } from 'orkos';
import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    ConfigModule,
    DatabaseInjectionKey,
    LoggerInjectionKey,
    ModuleName,
    createWorkerApplication,
} from '../../../src/app/index.ts';
import type { Config } from '../../../src/app/index.ts';
import { normalizeConfig } from '../../../src/app/modules/config/read.ts';
import { PACKAGE_PATH } from '../../../src/path.ts';

// The worker preset builds its own DatabaseModule, so the suite's database
// module cannot be injected: the connection is steered through the config
// instead. It is pinned to sqlite on every dialect the suite runs on, which
// is also the shape the migrate override has to fall through on (no
// migrations configured, so the schema still has to be created).
const DATABASE_PATH = path.join(
    PACKAGE_PATH,
    'writable',
    `test-worker-${process.env.VITEST_POOL_ID || '0'}.sql`,
);

async function buildWorkerConfig(input: Partial<Config> = {}): Promise<Config> {
    const config = await normalizeConfig({
        eventLogEnabled: false,
        // 0 inherits into core.worker.port, so the health listener takes an
        // ephemeral port
        port: 0,
        ...input,
    });

    config.redis = false;
    config.db = {
        type: 'better-sqlite3',
        database: DATABASE_PATH,
    };

    return config;
}

function createRecordingLogger() {
    const lines : string[] = [];

    const logger = createNoopLogger();
    const record = ((message: unknown) => {
        lines.push(String(message));

        return logger;
    }) as Logger['info'];

    logger.info = record;
    logger.debug = record as Logger['debug'];

    return {
        logger,
        lines,
    };
}

describe('app/factory', () => {
    it('should compose the worker application from the background modules only', () => {
        const app = createWorkerApplication({ config: new ConfigModule(buildWorkerConfig) });

        const names = app.getStatus().keys().toArray();

        expect(names).toEqual([
            ModuleName.CONFIG,
            ModuleName.LOGGER,
            ModuleName.CACHE,
            ModuleName.DATABASE,
            // the session manager, for the pending revocations
            ModuleName.OAUTH2,
            ModuleName.AUTHENTICATION,
            ModuleName.COMPONENTS,
            // the health listener, and nothing else that serves a request
            ModuleName.HTTP,
        ]);

        // nothing that writes the provisioning graph.
        expect(names).not.toContain(ModuleName.PROVISIONING);
        expect(names).not.toContain(ModuleName.MAIL);
        expect(names).not.toContain(ModuleName.IDENTITY);
    });

    it('should set up and tear down over a sqlite database', async () => {
        fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
        fs.rmSync(DATABASE_PATH, { force: true });

        const { logger, lines } = createRecordingLogger();

        const app = createWorkerApplication({ config: new ConfigModule(buildWorkerConfig) });

        app.container.register(LoggerInjectionKey, { useValue: logger });

        await app.setup();

        try {
            expect(app.getModuleStatus(ModuleName.DATABASE)).toEqual(ModuleStatus.Ready);
            expect(app.getModuleStatus(ModuleName.COMPONENTS)).toEqual(ModuleStatus.Ready);

            // the worker applies no migrations, and the sqlite options carry
            // none, so the schema must still have been created.
            const dataSource = app.container.resolve(DatabaseInjectionKey.DataSource);
            const queryRunner = dataSource.createQueryRunner();

            try {
                expect(await queryRunner.hasTable('auth_realms')).toBeTruthy();
            } finally {
                await queryRunner.release();
            }

            expect(lines.some((line) => line.startsWith('Background components started: oauth2-cleaner'))).toBeTruthy();

            // the boot line names the bound port, which is ephemeral here
            const listening = lines.find((line) => line.startsWith('Worker health listener on port '));
            const baseURL = `http://127.0.0.1:${listening!.replace(/\D/g, '')}`;

            // the first sweep runs right after start; wait for it to land
            await vi.waitFor(async () => {
                const body = await (await fetch(`${baseURL}/readyz`)).json();

                expect(body.components[0].lastSuccessAt).not.toBeNull();
            }, { timeout: 10_000, interval: 50 });

            const response = await fetch(`${baseURL}/readyz`);

            expect(response.status).toEqual(200);
            expect(await response.json()).toMatchObject({
                healthy: true,
                components: [{ name: 'oauth2-cleaner', overdue: false }],
            });

            // wget --spider, the image healthcheck, sends HEAD
            expect((await fetch(`${baseURL}/readyz`, { method: 'HEAD' })).status).toEqual(200);

            // nothing else is mounted
            expect((await fetch(`${baseURL}/users`)).status).toEqual(404);
            expect((await fetch(`${baseURL}/token`, { method: 'POST' })).status).toEqual(404);
        } finally {
            await app.teardown();
        }

        expect(app.getModuleStatus(ModuleName.DATABASE)).toEqual(ModuleStatus.TornDown);
        expect(app.container.tryResolve(DatabaseInjectionKey.DataSource).success).toBeFalsy();
    });

    it('should refuse to boot when the worker is disabled by configuration', async () => {
        fs.mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });
        fs.rmSync(DATABASE_PATH, { force: true });

        // a process started for nothing but the sweeps must not come up idle:
        // worker mode requires core.worker.enabled rather than ignoring it.
        const app = createWorkerApplication({ config: new ConfigModule(() => buildWorkerConfig({ worker: { enabled: false, port: 0 } })) });

        app.container.register(LoggerInjectionKey, { useValue: createNoopLogger() });

        try {
            await expect(app.setup()).rejects.toThrow(/core\.worker\.enabled/);
        } finally {
            await app.teardown();
        }
    });
});
