/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { IContainer } from 'eldin';
import type { DataSource } from 'typeorm';
import { ApplicationBuilder } from './builder.ts';
import {
    ComponentsModule,
    DatabaseModule,
    DefaultProvisioningSource,
    HTTPModule,
    LoggerInjectionKey,
    ProvisionerModule,
    WorkerHealthModule,
    verifySchemaOrSynchronize,
} from './modules/index.ts';
import type { CreateApplicationContext } from './types.ts';

export function createApplication(context: CreateApplicationContext = {}) {
    return new ApplicationBuilder()
        .withConfig(context.config)
        .withLogger()
        .withCache()
        .withMail()
        .withRuntime()
        .withDatabase()
        .withPolicy()
        .withProvisioning(new ProvisionerModule([
            new DefaultProvisioningSource(),
        ]))
        .withLdap()
        .withAuthentication()
        .withIdentity()
        .withOAuth2()
        .withComponents()
        .withHTTP(context.http || new HTTPModule())
        .build({ container: context.container });
}

/**
 * The worker never applies migrations, whatever `migrationEnabled` says: a
 * deployment lets one process own that DDL, and it is not this one. It does
 * still create a schema nobody migrates, which is the sqlite shape the shared
 * helper falls through to.
 */
async function migrateWorkerSchema(container: IContainer, dataSource: DataSource): Promise<void> {
    await verifySchemaOrSynchronize(container.resolve(LoggerInjectionKey), dataSource);
}

/**
 * Worker mode: the background components and the modules they stand on,
 * plus a health listener. OAuth2 and authentication are there for the session
 * manager, which finishes pending revocations (it signs logout tokens). No
 * API, identity, policy, ldap, mail or provisioning module, so the process
 * serves nothing but its own health and writes no provisioning graph.
 *
 * `core.worker.enabled` is REQUIRED here: a process started for nothing but
 * the sweeps refuses to boot with them off, rather than coming up idle.
 */
export function createWorkerApplication(context: CreateApplicationContext = {}) {
    return new ApplicationBuilder()
        .withConfig(context.config)
        .withLogger()
        .withCache()
        .withDatabase(new DatabaseModule({ migrate: migrateWorkerSchema }))
        .withOAuth2()
        .withAuthentication()
        .withComponents(new ComponentsModule({ required: true }))
        .withHTTP(new WorkerHealthModule())
        .build({ container: context.container });
}
