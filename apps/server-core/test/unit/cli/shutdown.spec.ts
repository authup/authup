/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createNoopLogger } from '@authup/server-kit';
import { Container } from 'eldin';
import process from 'node:process';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import type { Config, ShutdownState } from '../../../src/app/index.ts';
import { ConfigInjectionKey, HTTPInjectionKey, LoggerInjectionKey } from '../../../src/app/index.ts';
import { buildShutdownHandlersOptions, registerShutdownHandlers } from '../../../src/cli/commands/shutdown.ts';

type SignalHandler = (signal: NodeJS.Signals) => Promise<void>;

function captureSignalHandler() : () => SignalHandler {
    const handlers : SignalHandler[] = [];

    vi.spyOn(process, 'on').mockImplementation(((event: string, handler: SignalHandler) => {
        if (event === 'SIGTERM') {
            handlers.push(handler);
        }

        return process;
    }) as never);

    return () => handlers[0];
}

type CrashHandler = (error: unknown) => Promise<void>;

function captureCrashHandlers() : Record<string, CrashHandler | undefined> {
    const handlers : Record<string, CrashHandler | undefined> = {};

    vi.spyOn(process, 'on').mockImplementation(((event: string, handler: CrashHandler) => {
        handlers[event] = handler;

        return process;
    }) as never);

    return handlers;
}

describe('cli/commands/shutdown', () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        process.exitCode = undefined;
    });

    it('should tear down at once without a delay', async () => {
        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const handler = captureSignalHandler();
        const teardown = vi.fn().mockResolvedValue(undefined);

        registerShutdownHandlers({ teardown });

        await handler()('SIGTERM');

        expect(teardown).toHaveBeenCalledTimes(1);
        expect(exit).toHaveBeenCalledWith(0);
    });

    it('should signal first and hold the teardown back for the delay', async () => {
        vi.useFakeTimers();

        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const handler = captureSignalHandler();
        const teardown = vi.fn().mockResolvedValue(undefined);
        const onSignal = vi.fn();

        registerShutdownHandlers({ teardown }, { onSignal, delay: 5_000 });

        const done = handler()('SIGTERM');

        expect(onSignal).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(4_999);
        expect(teardown).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);
        await done;

        expect(teardown).toHaveBeenCalledTimes(1);
        expect(exit).toHaveBeenCalledWith(0);
    });

    it('should exit immediately on a second signal during the delay', async () => {
        vi.useFakeTimers();

        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const handler = captureSignalHandler();
        const teardown = vi.fn().mockResolvedValue(undefined);

        registerShutdownHandlers({ teardown }, { delay: 5_000 });

        handler()('SIGTERM');
        handler()('SIGTERM');

        expect(exit).toHaveBeenCalledWith(1);
        expect(teardown).not.toHaveBeenCalled();
    });

    it.each([
        ['uncaughtException'],
        ['unhandledRejection'],
    ])('should log, tear down and exit with 1 on an %s', async (event) => {
        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const handlers = captureCrashHandlers();
        const teardown = vi.fn().mockResolvedValue(undefined);
        const onSignal = vi.fn();
        const write = vi.spyOn(process.stderr, 'write').mockImplementation((() => true) as never);
        const logger = createNoopLogger();
        const error = vi.spyOn(logger, 'error');

        registerShutdownHandlers({ teardown }, {
            logger,
            onSignal,
            delay: 60_000,
        });

        const handler = handlers[event];

        expect(handler).toBeTypeOf('function');

        await handler!(new Error('boom'));

        expect(error).toHaveBeenCalledTimes(1);
        expect(error.mock.calls[0][0]).toContain('boom');
        // the registered logger may be the silent one: stderr carries the line too
        expect(String(write.mock.calls[0][0])).toContain('boom');
        expect(process.exitCode).toEqual(1);
        expect(onSignal).toHaveBeenCalledTimes(1);
        expect(teardown).toHaveBeenCalledTimes(1);
        expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it('should write to stderr without a logger and for a value that is no error', async () => {
        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const write = vi.spyOn(process.stderr, 'write').mockImplementation((() => true) as never);
        const handlers = captureCrashHandlers();
        const teardown = vi.fn().mockResolvedValue(undefined);

        registerShutdownHandlers({ teardown });

        await handlers.unhandledRejection!('boom');

        expect(write).toHaveBeenCalledTimes(1);
        expect(String(write.mock.calls[0][0])).toContain('boom');
        expect(teardown).toHaveBeenCalledTimes(1);
        expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    });

    it('should still exit with 1 when the logger and the teardown fail', async () => {
        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const write = vi.spyOn(process.stderr, 'write').mockImplementation((() => true) as never);
        const handlers = captureCrashHandlers();
        const teardown = vi.fn().mockRejectedValue(new Error('teardown failed'));
        const logger = createNoopLogger();

        vi.spyOn(logger, 'error').mockImplementation(() => {
            throw new Error('logger failed');
        });

        registerShutdownHandlers({ teardown }, { logger });

        await handlers.uncaughtException!(new Error('boom'));

        expect(write.mock.calls.map((call) => String(call[0])).join('')).toContain('boom');
        expect(exit).toHaveBeenCalledWith(1);
        expect(exit).not.toHaveBeenCalledWith(0);
    });

    it('should exit at once on a failure during a teardown', async () => {
        vi.useFakeTimers();

        const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        const handlers = captureCrashHandlers();
        const teardown = vi.fn().mockResolvedValue(undefined);
        const logger = createNoopLogger();
        const error = vi.spyOn(logger, 'error');

        registerShutdownHandlers({ teardown }, { logger, delay: 5_000 });

        handlers.SIGTERM!('SIGTERM');
        handlers.uncaughtException!(new Error('boom'));

        expect(error).toHaveBeenCalledTimes(1);
        expect(exit).toHaveBeenCalledExactlyOnceWith(1);
        expect(teardown).not.toHaveBeenCalled();
    });

    it('should hand the application logger to the handlers', () => {
        const container = new Container();
        const logger = createNoopLogger();

        container.register(ConfigInjectionKey, { useValue: { shutdownDelay: 0 } as Config });
        container.register(LoggerInjectionKey, { useValue: logger });

        expect(buildShutdownHandlersOptions(container).logger).toBe(logger);
    });

    it('should flip the shutdown state and read the delay from shutdownDelay', () => {
        const container = new Container();
        const state : ShutdownState = { active: false };

        container.register(ConfigInjectionKey, { useValue: { shutdownDelay: 7 } as Config });
        container.register(HTTPInjectionKey.ShutdownState, { useValue: state });

        const options = buildShutdownHandlersOptions(container);

        expect(options.delay).toEqual(7_000);

        options.onSignal!();

        expect(state.active).toBeTruthy();
    });

    it('should build options for an application without a listener of its own', () => {
        const container = new Container();

        container.register(ConfigInjectionKey, { useValue: { shutdownDelay: 0 } as Config });

        const options = buildShutdownHandlersOptions(container);

        expect(options.delay).toEqual(0);
        expect(() => options.onSignal!()).not.toThrow();
    });
});
