/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

// @vitest-environment node

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'dist');
const ENTRY = path.join(DIST, 'oauth2.mjs');

const FORBIDDEN = [
    'vue',
    'pinia',
    'ilingo',
    'validup',
    '@authup/core-http-kit',
    '@authup/core-kit',
];

const FORBIDDEN_SCOPES = [
    '@vuecs/',
    '@ilingo/',
    '@validup/',
];

function collectSpecifiers(file: string, seen = new Set<string>()): Set<string> {
    const specifiers = new Set<string>();

    if (seen.has(file)) {
        return specifiers;
    }

    seen.add(file);

    const content = readFileSync(file, 'utf8');
    const pattern = /(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

    for (const match of content.matchAll(pattern)) {
        const specifier = match[1] ?? match[2] ?? match[3]!;

        if (specifier.startsWith('.')) {
            for (const nested of collectSpecifiers(path.resolve(path.dirname(file), specifier), seen)) {
                specifiers.add(nested);
            }
        } else {
            specifiers.add(specifier);
        }
    }

    return specifiers;
}

describe.skipIf(!existsSync(ENTRY))('@authup/client-web-kit/oauth2 entry', () => {
    it('loads none of the vue, store, translation or http client dependencies', () => {
        const specifiers = [...collectSpecifiers(ENTRY)];

        expect(specifiers.filter((specifier) => FORBIDDEN.some(
            (name) => specifier === name || specifier.startsWith(`${name}/`),
        ) || FORBIDDEN_SCOPES.some((scope) => specifier.startsWith(scope)))).toEqual([]);
    });

    it('exports the login helpers', async () => {
        const entry = await import(ENTRY);

        expect(Object.keys(entry)).toEqual(expect.arrayContaining([
            'buildAuthorizeURL',
            'buildEndSessionURL',
            'createPKCE',
            'createState',
            'resolveLoginRedirect',
        ]));
    });

    it('is exported as its own entry', () => {
        const pkg = JSON.parse(readFileSync(path.join(DIST, '..', 'package.json'), 'utf8'));

        expect(pkg.exports['./oauth2']).toMatchObject({
            types: './dist/core/oauth2/index.d.ts',
            import: './dist/oauth2.mjs',
        });
        expect(existsSync(path.join(DIST, 'core', 'oauth2', 'index.d.ts'))).toBe(true);
    });
});

if (!existsSync(ENTRY)) {
    process.stderr.write('oauth2/entry.spec: dist/oauth2.mjs is absent, build the package to run it.\n');
}
