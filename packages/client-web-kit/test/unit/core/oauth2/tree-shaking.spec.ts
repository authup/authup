/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

// @vitest-environment node

import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const ENTRY = path.join(ROOT, 'dist', 'index.mjs');
const VIRTUAL = 'virtual:app';

describe.skipIf(!existsSync(ENTRY))('login helpers in a bundle', () => {
    it('should leave the store and its dependencies out when only the helpers are imported', async () => {
        const bundle = await rolldown({
            input: VIRTUAL,
            external: (id) => id !== VIRTUAL && !id.startsWith('.') && !path.isAbsolute(id),
            plugins: [{
                name: 'app',
                resolveId: (id) => (id === VIRTUAL ? id : undefined),
                load: (id) => (id === VIRTUAL ?
                    `import { buildAuthorizeURL, buildEndSessionURL, createPKCE, createState, resolveLoginRedirect } from ${JSON.stringify(ENTRY)};\n` +
                    'export default [buildAuthorizeURL, buildEndSessionURL, createPKCE, createState, resolveLoginRedirect];' :
                    undefined),
            }],
        });

        const { output } = await bundle.generate({ format: 'esm' });

        await bundle.close();

        expect(output[0].imports).toEqual(['@authup/kit']);
    });
});

if (!existsSync(ENTRY)) {
    process.stderr.write('oauth2/tree-shaking.spec: dist/index.mjs is absent, build the package to run it.\n');
}
