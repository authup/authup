/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IComponent } from 'hubwire';
import {
    createEventAggregatorComponent,
    createEventCleanerComponent,
    createOAuth2CleanerComponent,
} from '../../../components/index.ts';
import { AuthenticationInjectionKey } from '../authentication/index.ts';
import { CacheInjectionKey } from '../cache/index.ts';
import { ConfigInjectionKey } from '../config/index.ts';
import { DatabaseInjectionKey } from '../database/index.ts';
import { LoggerInjectionKey } from '../logger/index.ts';
import type { IModule } from 'orkos';
import { ModuleName } from '../constants.ts';
import type { IContainer } from 'eldin';
import { COMPONENT_HUNG_AFTER, COMPONENT_OVERDUE_AFTER, ComponentsInjectionKey } from './constants.ts';
import type { ComponentsHealth, ComponentsModuleOptions } from './types.ts';

export class ComponentsModule implements IModule {
    readonly name: string;

    readonly dependencies: string[];

    protected options: ComponentsModuleOptions;

    protected registry: { name: string, component: IComponent }[];

    protected startedAt: number | undefined;

    constructor(options: ComponentsModuleOptions = {}) {
        this.name = ModuleName.COMPONENTS;
        this.dependencies = [
            ModuleName.CONFIG,
            ModuleName.LOGGER,
            ModuleName.CACHE,
            ModuleName.DATABASE,
            ModuleName.AUTHENTICATION,
        ];
        this.options = options;
        this.registry = [];
    }

    async setup(container: IContainer): Promise<void> {
        const config = container.resolve(ConfigInjectionKey);
        const dataSource = container.resolve(DatabaseInjectionKey.DataSource);
        const logger = container.resolve(LoggerInjectionKey);

        container.register(ComponentsInjectionKey, { useValue: this });

        // worker mode requires it; the default mode follows the config, so an
        // API replica can hand the sweeps to a dedicated worker process.
        if (!config.worker.enabled) {
            if (this.options.required) {
                throw new Error('This process runs in worker mode, but core.worker.enabled is false. Set it to true for this process (WORKER_ENABLED=true), or start the API instead (`authup start` or `authup start core`), which runs the worker in process while the key is true.');
            }

            logger.info('The worker is disabled by configuration (core.worker.enabled: false).');

            return;
        }

        const cache = container.resolve(CacheInjectionKey);

        // Name and component travel together so the boot log can never drift
        // from what was actually registered.
        const registry: { name: string, component: IComponent }[] = [
            {
                name: 'oauth2-cleaner',
                component: createOAuth2CleanerComponent(
                    dataSource,
                    cache,
                    container.resolve(AuthenticationInjectionKey.SessionManager),
                    logger,
                ),
            },
        ];

        // The sweep only exists when rows are written AND at least one row
        // family carries an expiry — security events (eventLogRetentionDays)
        // and entity-CRUD events (eventLogEntityRetentionDays) are stamped
        // independently, so either non-zero retention needs the cleaner.
        const securitySweep = config.eventLogRetentionDays > 0;
        const entitySweep = config.eventLogEntityEnabled && config.eventLogEntityRetentionDays > 0;

        if (config.eventLogEnabled && (securitySweep || entitySweep)) {
            registry.push({
                name: 'event-cleaner',
                component: createEventCleanerComponent(dataSource, logger),
            });
        }

        // Rollups are counts of the rows the audit log writes, so they
        // exist exactly while it does, whatever the raw retention.
        if (config.eventLogEnabled) {
            registry.push({
                name: 'event-aggregator',
                component: createEventAggregatorComponent(
                    dataSource,
                    { retentionDays: config.eventLogAggregateRetentionDays },
                    logger,
                ),
            });
        }

        const components = registry.map((entry) => entry.component);

        this.registry = registry;
        this.startedAt = Date.now();

        // start() is deliberately fire-and-forget, so a rejection must be
        // caught here — an unhandled rejection is fatal on modern node.
        components.forEach((component) => {
            component.start().catch((e) => {
                logger.error('Starting a background component failed.');
                logger.error(e);
            });
        });

        // Info level, and the only line a healthy process writes about this:
        // the sweeps log nothing per tick, the production console transport
        // is info, and a worker whose whole job is these components would
        // otherwise boot silent.
        logger.info(`Background components started: ${registry.map((entry) => entry.name).join(', ')}.`);
    }

    async teardown(container: IContainer): Promise<void> {
        const logger = container.tryResolve(LoggerInjectionKey);

        const components = this.registry.map((entry) => entry.component);

        this.registry = [];
        this.startedAt = undefined;

        // Every schedule stops before any pass is awaited, so no component
        // starts a new sweep while another one drains. stop() does not wait
        // for a pass in flight; settled?.() does, so no sweep still queries
        // the data source once the database tears down.
        const stopped = await Promise.allSettled(components.map((component) => component.stop()));
        const settled = await Promise.allSettled(components.map((component) => component.settled?.()));

        const reasons = [...stopped, ...settled]
            .filter((result) => result.status === 'rejected')
            .map((result) => result.reason);

        if (reasons.length === 0) {
            return;
        }

        if (logger.success) {
            reasons.forEach((reason) => {
                logger.data.warn('Stopping a background component failed.');
                logger.data.warn(reason);
            });
        }

        // orkos tears the remaining modules down before it reports this, so
        // the process ends with a failure and the database is closed anyway.
        throw new AggregateError(reasons, 'Stopping the background components failed.');
    }

    /**
     * A component is overdue once it has gone COMPONENT_OVERDUE_AFTER without
     * a successful pass, counted from setup until its first one, unless a
     * pass is running and has not yet run for COMPONENT_HUNG_AFTER. A sweep
     * that keeps failing is caught and retried inside the component, so this
     * is the only place such a worker stops looking healthy.
     */
    getHealth(now: number = Date.now()): ComponentsHealth {
        const toISO = (value?: number) => (typeof value === 'number' ? new Date(value).toISOString() : null);

        const components = this.registry.map((entry) => {
            const {
                lastSuccessAt,
                lastErrorAt,
                lastRunAt,
                runningSince,
            } = entry.component.status();

            const hung = typeof runningSince === 'number' && now - runningSince > COMPONENT_HUNG_AFTER;
            const overdue = typeof runningSince === 'number' ?
                hung :
                now - (lastSuccessAt ?? this.startedAt ?? now) > COMPONENT_OVERDUE_AFTER;

            return {
                name: entry.name,
                lastSuccessAt: toISO(lastSuccessAt),
                lastErrorAt: toISO(lastErrorAt),
                lastRunAt: toISO(lastRunAt),
                runningSince: toISO(runningSince),
                overdue,
                hung,
            };
        });

        return {
            healthy: typeof this.startedAt === 'number' && components.every((component) => !component.overdue),
            hung: components.some((component) => component.hung),
            components,
        };
    }
}
