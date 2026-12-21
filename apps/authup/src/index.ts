#!/usr/bin/env node

/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 *
 * Released together with the other @authup packages, at one version.
 */

import 'reflect-metadata';
import { runMain } from 'citty';
import dotenv from 'dotenv';
import process from 'node:process';
import { createCLIEntryPointCommand } from './module.ts';

dotenv.config({
    debug: false,
    quiet: true,
});

Promise.try(() => createCLIEntryPointCommand())
    .then((command) => runMain(command))
    .catch((err) => {
        console.log(err); // eslint-disable-line no-console
        process.exit(1);
    });

