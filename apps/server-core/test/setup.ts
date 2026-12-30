/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import 'reflect-metadata';
import { createConnection } from 'node:net';
import { wait } from '@authup/kit';

import type { TestProject } from 'vitest/node';
import type { StartedTestContainer, WaitStrategy } from 'testcontainers';
import { GenericContainer, Wait } from 'testcontainers';
import { Redis } from 'ioredis';
import { hash } from '@authup/server-kit';
import {
    ApplicationBuilder,
    DatabaseInjectionKey,
    DefaultProvisioningSource,
    ProvisionerModule,
    UserEntity,
} from '../src/index.ts';
import { TEST_REDIS_KEY_PREFIX, buildWorkerDatabaseName, createTestDatabaseModuleForSetup } from './app/index.ts';

export type DatabaseConnectionConfig = {
    type: string,
    host: string,
    port: string,
    username: string,
    password: string,
    database: string,
    // DB_DRIVER_EXTRA: driver options as JSON
    extra?: string,
};

declare module 'vitest' {
    export interface ProvidedContext {
        OPENLDAP_CONTAINER_HOST: string
        OPENLDAP_CONTAINER_PORT: number
        DATABASE_CONNECTION: DatabaseConnectionConfig | null
    }
}

type ContainerConfig = {
    image: string,
    port: number,
    environment: Record<string, string>,
    waitStrategy?: WaitStrategy,
};

type DatabaseContainerConfig = ContainerConfig & {
    credentials: {
        username: string,
        password: string,
        database: string,
    },
    driverExtra?: string,
};

const DATABASE_CONTAINERS: Record<string, DatabaseContainerConfig> = {
    mysql: {
        image: 'mysql:9',
        port: 3306,
        environment: { MYSQL_ROOT_PASSWORD: 'start123' },
        // A fresh server has no warm caching_sha2_password cache, so the first login over a plain connection needs
        // the server's RSA key, which mysql2 fetches only when allowed.
        driverExtra: '{"allowPublicKeyRetrieval":true}',
        credentials: {
            username: 'root',
            password: 'start123',
            database: 'app',
        },
    },
    postgres: {
        image: 'postgres:18',
        port: 5432,
        // The image starts a temporary server for initialization before the final server.
        waitStrategy: Wait.forLogMessage(/database system is ready to accept connections/, 2),
        environment: {
            POSTGRES_DB: 'app',
            POSTGRES_PASSWORD: 'start123',
        },
        credentials: {
            username: 'postgres',
            password: 'start123',
            database: 'app',
        },
    },
};

const LDAP_CONTAINER: ContainerConfig = {
    image: 'osixia/openldap:2.6.15',
    port: 3890,
    environment: {
        OPENLDAP_BOOTSTRAP_SUFFIX: 'dc=example,dc=com',
        OPENLDAP_BOOTSTRAP_ORGANIZATION: 'example',
        OPENLDAP_BOOTSTRAP_DATA_ROOT_DN: 'cn=admin,dc=example,dc=com',
        // slappasswd -s password
        OPENLDAP_BOOTSTRAP_DATA_ROOT_PASSWORD_HASHED: '{SSHA}Cov5aqo617uVQRRXIED+aQyyGLqHvITL',
    },
};

const containers: StartedTestContainer[] = [];

function isReachable(host: string, port: number, timeoutMs = 2000): Promise<boolean> {
    return new Promise((resolve) => {
        const socket = createConnection({
            host,
            port,
        });
        const timer = setTimeout(() => {
            socket.destroy();
            resolve(false);
        }, timeoutMs);

        socket.on('connect', () => {
            clearTimeout(timer);
            socket.destroy();
            resolve(true);
        });

        socket.on('error', () => {
            clearTimeout(timer);
            socket.destroy();
            resolve(false);
        });
    });
}

async function startContainer(config: ContainerConfig): Promise<StartedTestContainer> {
    const container = await new GenericContainer(config.image)
        .withExposedPorts(config.port)
        .withEnvironment(config.environment)
        .withWaitStrategy(config.waitStrategy ?? Wait.forListeningPorts())
        .start();

    containers.push(container);

    return container;
}

async function setupLdap(project: TestProject) {
    const host = '127.0.0.1';

    if (await isReachable(host, LDAP_CONTAINER.port)) {
        project.provide('OPENLDAP_CONTAINER_HOST', host);
        project.provide('OPENLDAP_CONTAINER_PORT', LDAP_CONTAINER.port);

        return;
    }

    const container = await startContainer(LDAP_CONTAINER);

    project.provide('OPENLDAP_CONTAINER_HOST', container.getHost());
    project.provide('OPENLDAP_CONTAINER_PORT', container.getFirstMappedPort());
}

function buildDatabaseConnectionConfig(
    host: string,
    port: string,
    config: DatabaseContainerConfig,
): DatabaseConnectionConfig {
    return {
        type: process.env.DB_TYPE as string,
        host,
        port,
        username: config.credentials.username,
        password: config.credentials.password,
        database: config.credentials.database,
        extra: process.env.DB_DRIVER_EXTRA || config.driverExtra,
    };
}

function applyDatabaseConnectionConfig(connection: DatabaseConnectionConfig) {
    process.env.DB_TYPE = connection.type;
    process.env.DB_HOST = connection.host;
    process.env.DB_PORT = connection.port;
    process.env.DB_USERNAME = connection.username;
    process.env.DB_PASSWORD = connection.password;
    process.env.DB_DATABASE = connection.database;

    if (connection.extra) {
        process.env.DB_DRIVER_EXTRA = connection.extra;
    }
}

async function setupDatabase(project: TestProject) {
    const dbType = process.env.DB_TYPE;

    if (!dbType || dbType === 'better-sqlite3' || dbType === 'sqlite') {
        project.provide('DATABASE_CONNECTION', null);

        return;
    }

    const config = DATABASE_CONTAINERS[dbType];

    if (!config) {
        project.provide('DATABASE_CONNECTION', null);

        return;
    }

    if (process.env.DB_HOST) {
        const connection = buildDatabaseConnectionConfig(
            process.env.DB_HOST,
            process.env.DB_PORT || String(config.port),
            config,
        );

        // the global setup keeps the server's own DB_* settings; only the driver options are added
        if (connection.extra) {
            process.env.DB_DRIVER_EXTRA = connection.extra;
        }

        project.provide('DATABASE_CONNECTION', connection);

        return;
    }

    const container = await startContainer(config);

    const connection = buildDatabaseConnectionConfig(
        container.getHost(),
        String(container.getFirstMappedPort()),
        config,
    );

    applyDatabaseConnectionConfig(connection);
    project.provide('DATABASE_CONNECTION', connection);
}

// Redis outlives the per-run sqlite copies, so the keys of an earlier run are
// removed; a Redis shared with anything else keeps every key outside the prefix.
async function setupRedis() {
    if (!process.env.TEST_REDIS_URL) {
        return;
    }

    const client = new Redis(process.env.TEST_REDIS_URL);

    try {
        let cursor = '0';

        do {
            const [next, keys] = await client.scan(cursor, 'MATCH', `${TEST_REDIS_KEY_PREFIX}*`, 'COUNT', 1000);

            if (keys.length > 0) {
                await client.unlink(...keys);
            }

            cursor = next;
        } while (cursor !== '0');
    } finally {
        client.disconnect();
    }
}

async function provisionDatabase(database?: string) {
    const app = new ApplicationBuilder()
        .withConfig()
        .withLogger()
        .withDatabase(createTestDatabaseModuleForSetup(database))
        .withProvisioning(new ProvisionerModule([
            new DefaultProvisioningSource(),
        ]))
        .build();

    await app.setup();

    // Every request of the typed test client authenticates with Basic, so it
    // pays one password comparison: a low cost keeps that cheap.
    await app.container
        .resolve(DatabaseInjectionKey.DataSource)
        .getRepository(UserEntity)
        .update({ name: 'admin' }, { password: await hash('start123', 4) });

    await app.teardown();
}

async function setup(project: TestProject) {
    await Promise.all([
        setupLdap(project),
        setupDatabase(project),
        setupRedis(),
    ]);

    const connection = project.getProvidedContext().DATABASE_CONNECTION;

    if (connection) {
        for (let i = 1; i <= Number(project.config.maxWorkers); i++) {
            await provisionDatabase(buildWorkerDatabaseName(connection.database, `${i}`));
        }
    } else {
        await provisionDatabase();
    }

    await wait(0);
}

async function teardown() {
    await Promise.all(containers.map((c) => c.stop()));
}

export {
    setup,
    teardown,
};
