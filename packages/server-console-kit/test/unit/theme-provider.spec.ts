/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { ThemeProvider } from '../../src/theme/index.ts';
import { THEME_MANIFEST_REVALIDATE_INTERVAL } from '../../src/theme/constants.ts';

const roots : string[] = [];

function createDirectory(files: Record<string, string>) : string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'authup-theme-provider-'));

    roots.push(root);

    for (const [name, content] of Object.entries(files)) {
        const filePath = path.join(root, name);

        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, content, 'utf-8');
    }

    return root;
}

/** Moves the clock the provider reads past its reload debounce. */
function passRevalidateInterval() {
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + THEME_MANIFEST_REVALIDATE_INTERVAL);
}

describe('theme (ThemeProvider)', () => {
    afterEach(() => {
        vi.restoreAllMocks();

        while (roots.length > 0) {
            fs.rmSync(roots.pop() as string, { recursive: true, force: true });
        }
    });

    it('should fail the boot on an invalid manifest', async () => {
        const root = createDirectory({ 'theme.json': JSON.stringify({ version: 1, tokens: { bad: 'red' } }) });

        await expect(new ThemeProvider({ directoryPath: root }).load())
            .rejects.toThrow(/theme\.json/);
    });

    it('should fail the boot on malformed JSON', async () => {
        const root = createDirectory({ 'theme.json': '{ not json' });

        // Asserts the contract (fail loud, name the file), not the wording:
        // the decode goes through locter, so the parser's own message is
        // whatever it reports.
        await expect(new ThemeProvider({ directoryPath: root }).load())
            .rejects.toThrow(/theme\.json/);
    });

    it('should load a directory carrying no manifest', async () => {
        const root = createDirectory({ 'assets/theme.css': 'body{}' });

        const provider = new ThemeProvider({ directoryPath: root });

        await provider.load();

        expect(await provider.getManifest()).toBeUndefined();
        expect(await provider.getAssetsPath()).toBeDefined();
    });

    it('should ignore an assets path that is not a directory', async () => {
        const root = createDirectory({ assets: 'not a directory' });

        const provider = new ThemeProvider({ directoryPath: root });

        await provider.load();

        expect(await provider.getAssetsPath()).toBeUndefined();
    });

    it('should fail the boot when the manifest is a directory', async () => {
        // Odd, but it must fail loud rather than be read as "no manifest":
        // silently serving an un-themed page is this feature's worst mode.
        const root = createDirectory({ 'theme.json/keep': '' });

        await expect(new ThemeProvider({ directoryPath: root }).load())
            .rejects.toThrow(/theme\.json/);
    });

    it('should report no assets path when the directory is absent', async () => {
        const root = createDirectory({ 'theme.json': JSON.stringify({ version: 1 }) });

        const provider = new ThemeProvider({ directoryPath: root });

        await provider.load();

        expect(await provider.getAssetsPath()).toBeUndefined();
    });

    it('should pick up an assets directory created after the boot', async () => {
        // Captured once at boot, an operator adding assets/ later (or a
        // ConfigMap gaining it) would 404 every asset until the pod restarts,
        // even though the manifest itself hot-reloads and can start
        // referencing them.
        const root = createDirectory({ 'theme.json': JSON.stringify({ version: 1 }) });

        const provider = new ThemeProvider({ directoryPath: root });

        await provider.load();

        expect(await provider.getAssetsPath()).toBeUndefined();

        fs.mkdirSync(path.join(root, 'assets'), { recursive: true });

        // The resolution rides the same debounce as the manifest reload.
        passRevalidateInterval();

        expect(await provider.getAssetsPath()).toBeDefined();
    });

    describe('head fragment', () => {
        const FRAGMENT = '<meta name="operator" content="acme">';

        it('should NOT read the fragment when the flag is off', async () => {
            const root = createDirectory({
                'theme.json': JSON.stringify({ version: 1 }),
                'fragments/head.html': FRAGMENT,
            });

            const provider = new ThemeProvider({ directoryPath: root });

            await provider.load();

            // Dropping the file into the directory must do nothing on its
            // own — the fragment is raw markup on the IdP origin.
            expect(await provider.getHead('')).toEqual('');
        });

        it('should read the fragment when the flag is on', async () => {
            const root = createDirectory({
                'theme.json': JSON.stringify({ version: 1 }),
                'fragments/head.html': FRAGMENT,
            });

            const provider = new ThemeProvider({
                directoryPath: root,
                fragmentsEnabled: true,
            });

            await provider.load();

            expect(await provider.getHead('')).toEqual(FRAGMENT);
        });

        it('should tolerate the flag being on with no fragment file', async () => {
            const root = createDirectory({ 'theme.json': JSON.stringify({ version: 1 }) });

            const provider = new ThemeProvider({
                directoryPath: root,
                fragmentsEnabled: true,
            });

            await provider.load();

            expect(await provider.getHead('')).toEqual('');
        });

        it('should ignore an oversized fragment', async () => {
            const root = createDirectory({
                'theme.json': JSON.stringify({ version: 1 }),
                'fragments/head.html': '<!--'.padEnd(64 * 1024 + 10, 'x'),
            });

            const provider = new ThemeProvider({
                directoryPath: root,
                fragmentsEnabled: true,
            });

            await provider.load();

            expect(await provider.getHead('')).toEqual('');
        });

        it('should serve a fragment without a manifest', async () => {
            const root = createDirectory({ 'fragments/head.html': FRAGMENT });

            const provider = new ThemeProvider({
                directoryPath: root,
                fragmentsEnabled: true,
            });

            await provider.load();

            expect(await provider.getManifest()).toBeUndefined();
            expect(await provider.getHead('')).toEqual(FRAGMENT);
        });
    });

    describe('reload', () => {
        it('should keep the last good manifest when it becomes invalid', async () => {
            const root = createDirectory({
                'theme.json': JSON.stringify({
                    version: 1,
                    tokens: { '--authup-auth-accent': 'red' },
                }),
            });

            const provider = new ThemeProvider({ directoryPath: root });

            await provider.load();
            expect(await provider.getHead('')).toContain('red');

            fs.writeFileSync(
                path.join(root, 'theme.json'),
                JSON.stringify({ version: 1, tokens: { bad: 'blue' } }),
                'utf-8',
            );

            // A broken theme must never take down a login page, so the
            // request path keeps serving the previous value.
            passRevalidateInterval();
            expect(await provider.getHead('')).toContain('red');
        });

        it('should pick up a valid change', async () => {
            const root = createDirectory({
                'theme.json': JSON.stringify({
                    version: 1,
                    tokens: { '--authup-auth-accent': 'red' },
                }),
            });

            const provider = new ThemeProvider({ directoryPath: root });

            await provider.load();
            expect(await provider.getHead('')).toContain('red');

            fs.writeFileSync(
                path.join(root, 'theme.json'),
                JSON.stringify({
                    version: 1,
                    tokens: { '--authup-auth-accent': 'blue' },
                }),
                'utf-8',
            );

            passRevalidateInterval();
            expect(await provider.getHead('')).toContain('blue');
            expect(await provider.getHead('')).not.toContain('red');
        });
    });
});
