/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';

/**
 * The console bundles only the icons `NuxtIconBundle` finds by scanning the
 * source trees listed in vite.config.ts. A tree that drops out of that list
 * yields empty icon slots in the browser, not a build error.
 *
 * The assertions are on the icon DATA of the built entry: the names alone are
 * in the bundle either way, since the source that renders them is.
 */

const APP_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPOSITORY_ROOT = path.join(APP_ROOT, '..', '..');

async function readIconNames(directory: string) : Promise<string[]> {
    const names = new Set<string>();
    const files = await readdir(directory, { recursive: true });

    for (const file of files) {
        if (!file.endsWith('.ts') && !file.endsWith('.vue')) {
            continue;
        }

        const content = await readFile(path.join(directory, file), 'utf-8');

        for (const match of content.matchAll(/fa6-(?:solid|regular|brands):([a-z0-9-]+)/g)) {
            names.add(match[1]);
        }
    }

    return [...names].sort();
}

describe('icons', () => {
    let bundle: string;

    beforeAll(async () => {
        const root = path.join(APP_ROOT, 'dist');
        const html = await readFile(path.join(root, 'index.html'), 'utf-8');
        const entry = /src="[^"]*\/(assets\/[^"/]+\.js)"/.exec(html);

        expect(entry, 'no entry script found in dist/index.html').not.toBeNull();

        bundle = await readFile(path.join(root, entry![1]), 'utf-8');
    });

    function isBundled(name: string) {
        return new RegExp(`"${name}":\\{"(?:body|width|height|left|top|parent)"`).test(bundle);
    }

    it.each([
        'apps/client-admin-console/src',
        'packages/client-web-admin/src',
    ])('should bundle every icon named in %s', async (directory) => {
        const names = await readIconNames(path.join(REPOSITORY_ROOT, directory));

        expect(names.length).toBeGreaterThan(0);
        expect(names.filter((name) => !isBundled(name))).toEqual([]);
    });

    it('should not bundle the full font-awesome collections', () => {
        expect(isBundled('chess-knight')).toBe(false);
        expect(isBundled('bacterium')).toBe(false);
    });
});
