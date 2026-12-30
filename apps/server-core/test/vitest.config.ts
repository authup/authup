/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Every worker has a provisioned database of its own: a copy of the sqlite
// template, or a `<database>_<pool id>` database on a mysql/postgres server.
// Files sharing one corrupt each other's rows and fail on a different spec
// each run (#3405).
const databaseType = process.env.DB_TYPE;
const usesServerDatabase = !!databaseType &&
    databaseType !== 'better-sqlite3' &&
    databaseType !== 'sqlite';

export default defineConfig({
    test: {
        globalSetup: ['test/setup'],
        // reflect-metadata must be loaded in every test-file context (the
        // globalSetup above runs in an isolated context): @peculiar/x509 v2
        // pulls in tsyringe, which asserts the Reflect polyfill is present at
        // import time. Production entry points already import it first.
        setupFiles: ['reflect-metadata'],
        include: ['test/unit/**/*.spec.ts'],
        // A server run is structurally slower than the sqlite one, and heavy specs
        // (a full provisioning sync) tip over vitest's 5s default on a loaded CI
        // runner. The workers are capped, since each holds a connection pool.
        ...(usesServerDatabase ? { maxWorkers: 4, testTimeout: 30_000 } : {}),
    },
    plugins: [swc.vite()],
});
