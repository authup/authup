/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IContainer } from 'eldin';
import process from 'node:process';
import { ConfigInjectionKey, HTTPInjectionKey, LoggerInjectionKey } from '../../app/index.ts';
import { describeError } from '../../utils/index.ts';
import type { ShutdownHandlersOptions } from './types.ts';

const FORCE_EXIT_TIMEOUT_MS = 10_000;

/**
 * Terminate a long-running application on SIGINT / SIGTERM.
 *
 * The first signal tears the application down and exits with its outcome, a
 * second one exits immediately, and a teardown outlasting the timeout is
 * forced. Every command that keeps a process alive shares this, so a worker
 * answers a container stop exactly like the server does.
 *
 * Typed structurally rather than against orkos' `IApplication`: a console
 * role owns listeners rather than a module graph, and teardown is the whole
 * of what this needs.
 *
 * `onSignal` runs as the first signal arrives and `delay` (milliseconds)
 * holds the teardown back afterwards: the listener keeps serving while its
 * readiness route already answers 503, so a load balancer stops routing
 * here before the socket closes. The force timeout starts after the delay.
 *
 * An uncaught exception and an unhandled rejection write one line, skip the
 * delay, tear down and exit with 1: the process is not kept alive, its end
 * is made visible and orderly.
 */
export function registerShutdownHandlers(
    app: { teardown(): Promise<unknown> },
    options: ShutdownHandlersOptions = {},
) : void {
    let shuttingDown = false;
    const shutdown = async (reason: string, failed: boolean) => {
        if (shuttingDown) {
            process.exit(1);

            return;
        }

        shuttingDown = true;

        if (options.onSignal) {
            options.onSignal();
        }

        if (!failed && options.delay && options.delay > 0) {
            await new Promise<void>((resolve) => {
                setTimeout(resolve, options.delay);
            });
        }

        const force = setTimeout(() => {
            process.stderr.write(`\n${reason} teardown timed out after ${FORCE_EXIT_TIMEOUT_MS}ms — forcing exit.\n`);
            process.exit(1);
        }, FORCE_EXIT_TIMEOUT_MS);

        force.unref();

        try {
            await app.teardown();
            process.exit(failed ? 1 : 0);
        } catch (err) {
            process.stderr.write(`Error during ${reason} teardown: ${(err as Error).stack ?? String(err)}\n`);
            process.exit(1);
        }
    };

    // stderr always: the registered logger may be the silent one, and these
    // handlers replace node's own fatal report.
    const report = (line: string) => {
        process.stderr.write(`${line}\n`);

        try {
            options.logger?.error(line);
        } catch {
            // stderr has the line
        }
    };

    const fail = (reason: string) => (error: unknown) => {
        // set first: a teardown that never settles must not end with 0
        process.exitCode = 1;

        report(describeError(error, `The process ends on an ${reason}.`));

        return shutdown(reason, true);
    };

    process.on('SIGINT', (signal) => shutdown(signal, false));
    process.on('SIGTERM', (signal) => shutdown(signal, false));
    process.on('uncaughtException', fail('uncaughtException'));
    process.on('unhandledRejection', fail('unhandledRejection'));
}

/**
 * The drain of an application serving the API: the signal flips its
 * readiness route to 503 and `shutdownDelay` holds the teardown back.
 */
export function buildShutdownHandlersOptions(container: IContainer) : ShutdownHandlersOptions {
    const config = container.resolve(ConfigInjectionKey);
    const state = container.tryResolve(HTTPInjectionKey.ShutdownState);
    const logger = container.tryResolve(LoggerInjectionKey);

    return {
        delay: config.shutdownDelay * 1_000,
        logger: logger.success ? logger.data : undefined,
        onSignal: () => {
            if (state.success) {
                state.data.active = true;
            }
        },
    };
}
