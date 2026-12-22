/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packagesRoot = path.resolve(__dirname, '..', '..');

export default defineConfig({
    root: path.resolve(__dirname, '..'),
    plugins: [vue()],
    resolve: {
        alias: {
            '@authup/core-kit': path.join(packagesRoot, 'core-kit', 'src'),
            '@authup/errors': path.join(packagesRoot, 'errors', 'src'),
            '@authup/i18n': path.join(packagesRoot, 'i18n', 'src'),
            '@authup/kit': path.join(packagesRoot, 'kit', 'src'),
            '@authup/specs': path.join(packagesRoot, 'specs', 'src'),
        },
    },
    test: {
        environment: 'happy-dom',
        include: ['test/unit/**/*.spec.ts'],
    },
});
