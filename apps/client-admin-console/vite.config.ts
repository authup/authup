/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vuePlugin from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { NuxtIconBundle } from '@nuxt/icon/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packagesRoot = path.resolve(__dirname, '..', '..', 'packages');
const repositoryRoot = path.resolve(__dirname, '..', '..');

// What this console's standalone dev server must never hand out over `/@fs/`:
// its allow-list spans the workspace (the kit aliases), which holds the sqlite
// database with plaintext signing keys and `authup.yml`. A copy of
// `CONSOLE_FS_DENY` in apps/authup/src/dev/server/module.ts, kept local so the
// bundle gains no dependency on the CLI; keep the two in step. Supplying
// `fs.deny` REPLACES vite's default, so the first six entries restate it.
const FS_DENY = [
    '.env',
    '.env.*',
    '*.{crt,pem,key,p12,pfx,cer,der}',
    '.npmrc',
    '.yarnrc.yml',
    '**/.git/**',
    '**/*.sql',
    '**/*.sqlite',
    '**/authup.yml',
    '**/.env',
    '**/.env.*',
    '**/writable/**',
];

export default defineConfig({
    // The canonical mount point: server-core serves the bundle at
    // `<publicUrl>/console/admin` (rebasing asset hrefs per request when publicUrl
    // carries a sub-path), and a standalone host serves the dist under
    // `/console/admin` on its own origin. See src/config.ts for the runtime
    // configuration contract.
    base: '/console/admin/',
    // The standalone dev server (`npm run dev`, JS-token mode against
    // VITE_API_URL) keeps vite's default port, which is the origin
    // `trustedOrigins` seeds outside production (`DEVELOPMENT_ORIGIN` in
    // `@authup/server-config`), so the login redirect is allowed without any
    // TRUSTED_ORIGINS configuration. `strictPort` is what makes that hold: on
    // a taken port vite otherwise shifts to the next one silently, and the
    // seeded origin stops applying while the console still comes up.
    // `npm run dev` at the repository root (`authup dev`) needs no seed at
    // all: it serves this console on server-core's own origin, so no
    // cross-origin redirect is ever made.
    // `fs.strict: 'extended'` checks every module request against the
    // allow/deny lists before a plugin loads it (see apps/authup dev mode);
    // `FS_DENY` above is the deny list.
    server: {
        strictPort: true,
        fs: {
            strict: 'extended',
            deny: FS_DENY,
        },
    },
    experimental: {
        // Asset URLs that JavaScript resolves at RUNTIME (the preload helper
        // fetching a lazy route's stylesheet) must be relative to the
        // importing chunk, not the absolute `/console/admin/` base: server-core
        // rebases the hrefs in index.html for a sub-path publicUrl, but it
        // never sees the ones inside the bundle, so those would 404 there
        // and the route would fail to load.
        renderBuiltUrl(filename, { hostType }) {
            // The stylesheet's font `url()`s are the same case one level
            // down. Only index.html keeps the absolute base: that is what
            // server-core rebases.
            if (hostType === 'js' || hostType === 'css') {
                return { relative: true };
            }

            return undefined;
        },
    },
    plugins: [
        vuePlugin(),
        tailwindcss(),
        // Bundle ONLY the icons this app renders — same setup as
        // apps/client-account-console/vite.config.ts (see the rationale in
        // apps/client-auth-console/vite.config.ts). Every path that can
        // carry an icon name must be listed; a path that stops matching
        // yields an empty icon slot, not a build error.
        NuxtIconBundle({
            cwd: repositoryRoot,
            scan: {
                globInclude: [
                    'apps/client-admin-console/src/**/*.{vue,ts}',
                    'packages/client-web-admin/src/**/*.{vue,ts}',
                    'packages/client-web-components/src/**/*.{vue,ts}',
                    'node_modules/@vuecs/icons-font-awesome/dist/*.mjs',
                ],
                globExclude: [],
            },
        }),
    ],
    resolve: {
        // Single copy of the state/runtime singletons. The kit is bundled from
        // source, so without this its `pinia` resolves from
        // packages/client-web-kit/node_modules while the app's resolves here,
        // and the two `Symbol('pinia')` values never meet.
        dedupe: ['pinia', 'vue', 'vue-router'],
        alias: [
            // The offline build of iconify: no API provider, so an icon the
            // bundle lacks renders empty in dev as in production, where the
            // shell's script policy (connect-src) would refuse the fetch to
            // api.iconify.design anyway. Exact match only, the `/offline`
            // entry itself must not be rewritten.
            { find: /^@iconify\/vue$/, replacement: '@iconify/vue/offline' },
            ...Object.entries({
                '@authup/access': path.join(packagesRoot, 'access', 'src'),
                '@authup/core-kit': path.join(packagesRoot, 'core-kit', 'src'),
                '@authup/core-http-kit': path.join(packagesRoot, 'core-http-kit', 'src'),
                '@authup/core-realtime-kit': path.join(packagesRoot, 'core-realtime-kit', 'src'),
                '@authup/errors': path.join(packagesRoot, 'errors', 'src'),
                '@authup/i18n': path.join(packagesRoot, 'i18n', 'src'),
                '@authup/kit': path.join(packagesRoot, 'kit', 'src'),
                '@authup/client-web-admin': path.join(packagesRoot, 'client-web-admin', 'src'),
                '@authup/client-web-components': path.join(packagesRoot, 'client-web-components', 'src'),
                '@authup/client-web-kit': path.join(packagesRoot, 'client-web-kit', 'src'),
                '@authup/client-web-components-theme': path.join(packagesRoot, 'client-web-components-theme', 'src'),
                '@authup/client-web-theme': path.join(packagesRoot, 'client-web-theme', 'src'),
                '@authup/specs': path.join(packagesRoot, 'specs', 'src'),
            }).map(([find, replacement]) => ({ find, replacement })),
        ],
    },
});
