/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ICache, Logger } from '@authup/server-kit';
import { createNoopLogger } from '@authup/server-kit';
import type { IContainer } from 'eldin';
import { Container } from 'eldin';
import type { DataSource } from 'typeorm';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { CacheInjectionKey } from '../../../../../src/app/modules/cache/index.ts';
import { ComponentsModule } from '../../../../../src/app/modules/components/index.ts';
import type { Config } from '../../../../../src/app/modules/config/index.ts';
import { AuthenticationInjectionKey } from '../../../../../src/app/modules/authentication/index.ts';
import { ConfigInjectionKey } from '../../../../../src/app/modules/config/index.ts';
import { normalizeConfig } from '../../../../../src/app/modules/config/read.ts';
import { DatabaseInjectionKey } from '../../../../../src/app/modules/database/index.ts';
import { LoggerInjectionKey } from '../../../../../src/app/modules/logger/index.ts';
import { FakeSessionManager } from '../../../core/helpers/index.ts';

const flushMicrotasks = async () => {
    for (let i = 0; i < 20; i++) {
        await Promise.resolve();
    }
};

type ComponentsTestContext = {
    container: Container,
    findMock: ReturnType<typeof vi.fn>,
    infoLines: string[]
};

// The sweeps select expiring ids first and delete them by id, so `find` is
// the call every sweep makes; a `delete` only follows a non-empty batch.
const createContext = (config: Config) : ComponentsTestContext => {
    const findMock = vi.fn().mockResolvedValue([]);
    const queryBuilder = {
        orderBy() {
            return this;
        },
        async getMany() {
            return [];
        },
    };
    const dataSource = {
        getRepository: () => ({
            find: findMock,
            delete: vi.fn().mockResolvedValue({ affected: 0 }),
            createQueryBuilder: () => queryBuilder,
        }),
    } as unknown as DataSource;

    // the boot log is the only surface a healthy process writes about the
    // components, so it is asserted rather than discarded.
    const infoLines : string[] = [];
    const logger = createNoopLogger();

    logger.info = ((message: unknown) => {
        infoLines.push(String(message));

        return logger;
    }) as Logger['info'];

    const container = new Container();

    container.register(ConfigInjectionKey, { useValue: config });
    container.register(CacheInjectionKey, { useValue: {} as ICache });
    container.register(DatabaseInjectionKey.DataSource, { useValue: dataSource });
    container.register(LoggerInjectionKey, { useValue: logger });
    container.register(AuthenticationInjectionKey.SessionManager, { useValue: new FakeSessionManager() });

    return {
        container,
        findMock,
        infoLines,
    };
};

describe('app/modules/components', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('should stop started cron components on teardown', async () => {
        const config = await normalizeConfig({ eventLogEnabled: false });

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const {
            container,
            findMock,
            infoLines,
        } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        // the audit log is off, so the event cleaner is not registered and
        // must not be named
        expect(infoLines).toContain('Background components started: oauth2-cleaner.');

        expect(findMock).toHaveBeenCalledTimes(2);

        await vi.advanceTimersByTimeAsync(60_000);
        expect(findMock).toHaveBeenCalledTimes(4);

        await module.teardown(container);

        await vi.advanceTimersByTimeAsync(180_000);
        expect(findMock).toHaveBeenCalledTimes(4);
    });

    it('should report a component that fails to stop', async () => {
        const { container } = createContext(await normalizeConfig({ eventLogEnabled: false }));

        const reason = new Error('stop failed');
        const module = new class extends ComponentsModule {
            override async setup(container: IContainer) {
                await super.setup(container);

                const { component } = this.registry[0]!;
                const stop = component.stop.bind(component);

                component.stop = async () => {
                    await stop();

                    throw reason;
                };
            }
        }();

        await module.setup(container);
        await flushMicrotasks();

        await expect(module.teardown(container)).rejects.toMatchObject({ errors: [reason] });
    });

    it('should register no components when they are disabled by config', async () => {
        const config = await normalizeConfig({ worker: { enabled: false, port: 0 } });

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const {
            container,
            findMock,
            infoLines,
        } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        expect(infoLines).toContain('The worker is disabled by configuration (core.worker.enabled: false).');
        expect(infoLines.some((line) => line.startsWith('Background components started'))).toBeFalsy();

        expect(findMock).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(180_000);
        expect(findMock).not.toHaveBeenCalled();

        // teardown must stay safe with nothing registered
        await expect(module.teardown(container)).resolves.toBeUndefined();
    });

    it('should refuse to boot when required and the worker is disabled', async () => {
        const config = await normalizeConfig({ worker: { enabled: false, port: 0 } });

        const { container, findMock } = createContext(config);

        const module = new ComponentsModule({ required: true });

        await expect(module.setup(container)).rejects.toThrow(/core\.worker\.enabled/);
        expect(findMock).not.toHaveBeenCalled();
    });

    it('should name every registered component in the boot log', async () => {
        // The sweeps write nothing per tick and the production console
        // transport is info level, so this line is all an operator gets to
        // tell a working worker from a silent one. It must name what was
        // actually registered, which is why the audit log stays on here.
        const config = await normalizeConfig({});

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const { container, infoLines } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        expect(infoLines).toContain('Background components started: oauth2-cleaner, event-cleaner, event-aggregator.');

        await module.teardown(container);
    });

    it('should report an overdue component once its sweeps keep failing', async () => {
        const config = await normalizeConfig({ eventLogEnabled: false });

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const { container, findMock } = createContext(config);

        const module = new ComponentsModule();

        expect(module.getHealth().healthy).toBeFalsy();

        await module.setup(container);
        await flushMicrotasks();

        const healthy = module.getHealth();

        expect(healthy.healthy).toBeTruthy();
        expect(healthy.components).toEqual([{
            name: 'oauth2-cleaner',
            lastSuccessAt: '2026-01-01T00:00:30.000Z',
            lastErrorAt: null,
            lastRunAt: '2026-01-01T00:00:30.000Z',
            runningSince: null,
            overdue: false,
            hung: false,
        }]);

        // the database goes away after boot: every tick fails and is retried
        findMock.mockRejectedValue(new Error('database gone'));

        await vi.advanceTimersByTimeAsync(4 * 60_000);
        expect(module.getHealth().healthy).toBeTruthy();

        await vi.advanceTimersByTimeAsync(2 * 60_000);

        const overdue = module.getHealth();

        expect(overdue.healthy).toBeFalsy();
        expect(overdue.components[0]).toEqual({
            name: 'oauth2-cleaner',
            lastSuccessAt: '2026-01-01T00:00:30.000Z',
            lastErrorAt: '2026-01-01T00:06:00.000Z',
            lastRunAt: '2026-01-01T00:06:00.000Z',
            runningSince: null,
            overdue: true,
            hung: false,
        });

        // one successful tick brings it back
        findMock.mockResolvedValue([]);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(module.getHealth().healthy).toBeTruthy();

        await module.teardown(container);
        expect(module.getHealth().healthy).toBeFalsy();
    });

    it('should report an overdue component that never succeeded, counted from setup', async () => {
        const config = await normalizeConfig({ eventLogEnabled: false });

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const { container, findMock } = createContext(config);

        // the database is unreachable from boot
        findMock.mockRejectedValue(new Error('database gone'));

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        expect(module.getHealth().healthy).toBeTruthy();

        await vi.advanceTimersByTimeAsync(6 * 60_000);
        expect(module.getHealth()).toEqual({
            healthy: false,
            hung: false,
            components: [{
                name: 'oauth2-cleaner',
                lastSuccessAt: null,
                lastErrorAt: '2026-01-01T00:06:00.000Z',
                lastRunAt: '2026-01-01T00:06:00.000Z',
                runningSince: null,
                overdue: true,
                hung: false,
            }],
        });

        await module.teardown(container);
    });

    it('should count a pass in flight as progress until it has run too long', async () => {
        const config = await normalizeConfig({ eventLogEnabled: false });

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const { container, findMock } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        // the next pass does not return, as a large drain or a hung query would
        const pass = Promise.withResolvers<unknown[]>();

        findMock.mockReturnValue(pass.promise);
        await vi.advanceTimersByTimeAsync(60_000);

        await vi.advanceTimersByTimeAsync(10 * 60_000);
        expect(module.getHealth()).toEqual({
            healthy: true,
            hung: false,
            components: [{
                name: 'oauth2-cleaner',
                lastSuccessAt: '2026-01-01T00:00:30.000Z',
                lastErrorAt: null,
                lastRunAt: '2026-01-01T00:00:30.000Z',
                runningSince: '2026-01-01T00:01:00.000Z',
                overdue: false,
                hung: false,
            }],
        });

        // past the hang ceiling it is overdue, even though it is still running
        await vi.advanceTimersByTimeAsync(25 * 60_000);
        expect(module.getHealth().healthy).toBeFalsy();
        expect(module.getHealth().hung).toBeTruthy();
        expect(module.getHealth().components[0].overdue).toBeTruthy();
        expect(module.getHealth().components[0].hung).toBeTruthy();

        pass.resolve([]);
        await module.teardown(container);
    });

    it('should wait on teardown for a pass in flight', async () => {
        const config = await normalizeConfig({ eventLogEnabled: false });

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const { container, findMock } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        const pass = Promise.withResolvers<unknown[]>();

        findMock.mockReturnValue(pass.promise);
        await vi.advanceTimersByTimeAsync(60_000);

        // the database is never torn down beneath a running sweep
        let tornDown = false;
        const teardown = module.teardown(container).then(() => {
            tornDown = true;
        });

        await flushMicrotasks();
        expect(tornDown).toBeFalsy();

        pass.resolve([]);
        await teardown;
        expect(tornDown).toBeTruthy();
    });

    it('should stop every component before waiting for a pass in flight', async () => {
        const config = await normalizeConfig({});

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        const { container, findMock } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        // oauth2-cleaner, first in line, holds its next pass open, as a
        // large drain would; the event cleaner (the sweep that selects on
        // `expiring`) keeps completing, so it would sweep again if it were
        // still scheduled while teardown waits for oauth2-cleaner.
        const pass = Promise.withResolvers<unknown[]>();
        let held = false;

        findMock.mockImplementation(async (options: { where?: { expiring?: boolean } }) => {
            if (!held && !options.where?.expiring) {
                held = true;

                return pass.promise;
            }

            return [];
        });
        await vi.advanceTimersByTimeAsync(60_000);

        const teardown = module.teardown(container);

        await flushMicrotasks();

        const calls = findMock.mock.calls.length;

        // while the held pass drains, no component sweeps again
        await vi.advanceTimersByTimeAsync(3 * 60_000);
        expect(findMock).toHaveBeenCalledTimes(calls);

        pass.resolve([]);
        await teardown;
    });

    it('should be unhealthy when one of several components is overdue', async () => {
        const config = await normalizeConfig({});

        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:30.000Z'));

        // the cleaners succeed against the mocked data source, while the
        // aggregator's reads are not mocked, so every one of its passes fails
        const { container } = createContext(config);

        const module = new ComponentsModule();

        await module.setup(container);
        await flushMicrotasks();

        await vi.advanceTimersByTimeAsync(6 * 60_000);

        const health = module.getHealth();

        expect(health.healthy).toBeFalsy();
        expect(health.components.map((c) => [c.name, c.overdue])).toEqual([
            ['oauth2-cleaner', false],
            ['event-cleaner', false],
            ['event-aggregator', true],
        ]);

        await module.teardown(container);
    });
});
