/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { describe, expect, it } from 'vitest';
import {
    applyTheme,
    buildThemeHead,
    describeThemeManifest,
    parseThemeManifest,
} from '../../src/theme/index.ts';
import type { IThemeProvider, ThemeManifest } from '../../src/theme/index.ts';
import {
    injectHeadContent,
    removeFaviconLinks,
    stampDocumentTitle,
} from '../../src/html.ts';

function createProvider(manifest: ThemeManifest | undefined) : IThemeProvider {
    return {
        load: async () => { /* noop */ },
        getManifest: async () => manifest,
        getAssetsPath: async () => undefined,
        getHead: async (basePath: string) => (manifest ? buildThemeHead(manifest, basePath) : ''),
    };
}

describe('theme', () => {
    describe('describeThemeManifest', () => {
        const KEYS = [
            'version',
            'title',
            'favicon',
            'logo',
            'logoDark',
            'stylesheet',
            'tokens',
            'tokensDark',
        ];

        it('should describe a draft 2020-12 object that requires the version alone', () => {
            const schema = describeThemeManifest();

            expect(schema.$schema).toEqual('https://json-schema.org/draft/2020-12/schema');
            expect(schema.type).toEqual('object');
            expect(schema.required).toEqual(['version']);
        });

        it('should list the manifest keys and $schema, and refuse any other', () => {
            const schema = describeThemeManifest();

            expect(Object.keys(schema.properties as object).sort()).toEqual(['$schema', ...KEYS].sort());
            expect(schema.additionalProperties).toBe(false);
        });

        it('should name exactly the keys the parser accepts', async () => {
            const values : Record<string, unknown> = {
                $schema: 'https://authup.org/schema/theme.json',
                version: 1,
                title: 'ACME',
                favicon: 'assets/favicon.svg',
                logo: 'assets/logo.svg',
                logoDark: 'assets/logo-dark.svg',
                stylesheet: 'assets/theme.css',
                tokens: { '--authup-auth-accent': 'red' },
                tokensDark: { '--authup-auth-accent': 'blue' },
            };
            const { properties } = describeThemeManifest();

            expect(Object.keys(properties as object).sort()).toEqual(Object.keys(values).sort());

            const manifest = await parseThemeManifest(values, 'theme.json');

            expect(Object.keys(manifest).sort()).toEqual([...KEYS].sort());
        });

        it('should carry the constraints that have a JSON Schema form', () => {
            const { properties } = describeThemeManifest();

            expect(properties).toMatchObject({
                $schema: { type: 'string' },
                version: { const: 1 },
                title: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 200,
                },
                logo: { type: 'string', pattern: '^assets\\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$' },
                tokens: {
                    type: 'object',
                    propertyNames: { pattern: '^--[a-z][a-z0-9-]*$' },
                    additionalProperties: {
                        type: 'string',
                        minLength: 1,
                        maxLength: 256,
                    },
                },
            });
        });
    });

    describe('parseThemeManifest', () => {
        it('should accept a minimal manifest', async () => {
            const manifest = await parseThemeManifest({ version: 1 }, 'theme.json');

            expect(manifest.version).toEqual(1);
        });

        it('should reject an unknown contract version', async () => {
            await expect(parseThemeManifest({ version: 2 }, 'theme.json')).rejects.toThrow();
        });

        it('should reject an unknown key', async () => {
            // .strict() — a typo must fail the boot, not silently do nothing.
            await expect(parseThemeManifest(
                { version: 1, stylesheets: 'assets/theme.css' },
                'theme.json',
            )).rejects.toThrow();
        });

        it('should accept and drop the $schema key an editor reads', async () => {
            const manifest = await parseThemeManifest(
                {
                    $schema: 'https://authup.org/schema/theme.json',
                    version: 1,
                    title: 'ACME',
                },
                'theme.json',
            );

            expect(manifest).toEqual({ version: 1, title: 'ACME' });
        });

        it('should reject a $schema that is not a string', async () => {
            await expect(parseThemeManifest({ $schema: 1, version: 1 }, 'theme.json'))
                .rejects.toThrow(/\$schema: must be a string/);
        });

        it('should name the file and the offending path', async () => {
            await expect(parseThemeManifest(
                { version: 1, tokens: { '--ok': 'red', 'not-a-token': 'red' } },
                '/etc/authup/theme/theme.json',
            )).rejects.toThrow(/\/etc\/authup\/theme\/theme\.json/);
        });

        it.each([
            ['--Authup-Accent', 'uppercase'],
            ['authup-accent', 'no leading dashes'],
            ['--1accent', 'leading digit'],
            ['--authup accent', 'whitespace'],
        ])('should reject the token name %s (%s)', async (name) => {
            await expect(parseThemeManifest(
                { version: 1, tokens: { [name]: 'red' } },
                'theme.json',
            )).rejects.toThrow();
        });

        it.each([
            ['red}html{display:none', 'closes the declaration block'],
            ['red;color:blue', 'injects a second declaration'],
            ['</style><script>x()</script>', 'breaks out of the style element'],
            ['url(https://evil.example.com/x)', 'turns the block into a request sink'],
            ['expression(alert(1))', 'legacy dynamic expression'],
            ['red/*comment', 'opens a comment'],
            ['@import "x"', 'starts an at-rule'],
            // A `{` opens a block inside the declaration and swallows the rule
            // that follows, so one stray brace in a light token silently
            // absorbs the whole `.dark` rule and dark mode stops applying.
            ['red{', 'opens a block that swallows the next rule'],
            // Blocking url( alone does not close the request-sink hole: these
            // all take a bare string URL, and a logo token is substituted
            // straight into an image-accepting property.
            ['image-set("https://evil.example.com/x.png" 1x)', 'fetches via image-set'],
            ['-webkit-image-set("https://evil.example.com/x.png" 1x)', 'fetches via a vendor prefix'],
            ['image("https://evil.example.com/x.png")', 'fetches via image'],
            ['src("https://evil.example.com/x.png")', 'fetches via src'],
            ['cross-fade(image-set("https://evil.example.com/x.png" 1x), none)', 'fetches via cross-fade'],
            ['element(#x)', 'renders document content into a paint sink'],
            ['paint(evil)', 'renders a paint worklet'],
        ])('should reject the token value %s (%s)', async (value) => {
            await expect(parseThemeManifest(
                { version: 1, tokens: { '--authup-auth-accent': value } },
                'theme.json',
            )).rejects.toThrow();
        });

        it('should accept realistic token values', async () => {
            const manifest = await parseThemeManifest({
                version: 1,
                tokens: {
                    '--authup-periwinkle': '#c0392b',
                    '--authup-auth-card-max-width': '520px',
                    '--font-sans': 'Inter, system-ui, sans-serif',
                    '--authup-auth-card-box-shadow': '0 1px 2px rgba(0,0,0,.1)',
                    '--radius-md': '2px',
                    '--text-6xl': '3.75rem',
                    // the function denylist must key on whole names, so a
                    // value merely CONTAINING one stays valid
                    '--authup-auth-backdrop': 'linear-gradient(to right, #fff, #000)',
                    '--authup-surface-card': 'color-mix(in oklab, var(--a), var(--b) 40%)',
                    '--authup-auth-card-padding': 'clamp(1rem, 2vw, 3rem)',
                    '--authup-brand-image-token': 'var(--brand-image)',
                },
            }, 'theme.json');

            expect(Object.keys(manifest.tokens ?? {})).toHaveLength(10);
        });

        it.each([
            ['/etc/passwd', 'absolute'],
            ['../../etc/passwd', 'escapes the theme root'],
            ['assets/../../etc/passwd', 'traverses out of assets'],
            ['assets/a/../../../etc/passwd', 'traverses via a nested segment'],
            ['theme.css', 'outside the assets directory'],
            ['assets/index.html', 'not an allowlisted extension'],
            ['assets/payload.js', 'not an allowlisted extension'],
        ])('should reject the asset path %s (%s)', async (value) => {
            await expect(parseThemeManifest(
                { version: 1, stylesheet: value },
                'theme.json',
            )).rejects.toThrow();
        });

        it('should accept an asset path inside assets/', async () => {
            const manifest = await parseThemeManifest({
                version: 1,
                stylesheet: 'assets/theme.css',
                favicon: 'assets/brand/favicon.svg',
            }, 'theme.json');

            expect(manifest.stylesheet).toEqual('assets/theme.css');
            expect(manifest.favicon).toEqual('assets/brand/favicon.svg');
        });
    });

    describe('buildThemeHead', () => {
        it('should emit the token block into its own cascade layer', async () => {
            const head = buildThemeHead({
                version: 1,
                tokens: { '--authup-auth-accent': '#c0392b' },
            }, '');

            expect(head).toEqual(
                '<style>@layer authup-theme{:root{--authup-auth-accent:#c0392b}}</style>',
            );
        });

        it('should emit .dark AFTER :root so the color-mode toggle keeps working', async () => {
            const head = buildThemeHead({
                version: 1,
                tokens: { '--authup-surface-app': '#fff' },
                tokensDark: { '--authup-surface-app': '#141312' },
            }, '');

            expect(head.indexOf(':root'))
                .toBeLessThan(head.indexOf('.dark'));
            expect(head).toContain(':root{--authup-surface-app:#fff}');
            expect(head).toContain('.dark{--authup-surface-app:#141312}');
        });

        it('should emit the stylesheet link last so it beats the token block', async () => {
            const head = buildThemeHead({
                version: 1,
                tokens: { '--authup-auth-accent': 'red' },
                favicon: 'assets/favicon.svg',
                stylesheet: 'assets/theme.css',
            }, '');

            expect(head.indexOf('<style>'))
                .toBeLessThan(head.indexOf('rel="stylesheet"'));
            expect(head.indexOf('rel="icon"'))
                .toBeLessThan(head.indexOf('rel="stylesheet"'));
        });

        it('should map an asset path onto the /theme mount', async () => {
            const head = buildThemeHead({
                version: 1,
                stylesheet: 'assets/theme.css',
            }, '');

            expect(head).toContain('href="/theme/theme.css"');
        });

        it('should prefix asset hrefs with the sub-path base', async () => {
            // rebaseAssetURLs only rewrites the fixed console vite bases
            // (/console/auth/, /console/account/), so /theme hrefs must
            // be built prefixed.
            const head = buildThemeHead({
                version: 1,
                favicon: 'assets/favicon.svg',
                stylesheet: 'assets/theme.css',
            }, '/auth');

            expect(head).toContain('href="/auth/theme/favicon.svg"');
            expect(head).toContain('href="/auth/theme/theme.css"');
        });

        it('should emit nothing for an empty manifest', async () => {
            expect(buildThemeHead({ version: 1 }, '')).toEqual('');
            expect(buildThemeHead({ version: 1, tokens: {} }, '')).toEqual('');
        });
    });

    describe('buildThemeHead (logo)', () => {
        it('should emit the logo token pair for both consoles', async () => {
            const head = buildThemeHead({ version: 1, logo: 'assets/logo.svg' }, '');

            expect(head).toContain('--authup-auth-logo-image:url("/theme/logo.svg")');
            expect(head).toContain('--authup-auth-logo-mark-visibility:hidden');
            expect(head).toContain('--authup-account-logo-image:url("/theme/logo.svg")');
            expect(head).toContain('--authup-account-logo-mark-visibility:hidden');
        });

        it('should prefix the logo url with the sub-path base', async () => {
            const head = buildThemeHead({ version: 1, logo: 'assets/logo.png' }, '/auth');

            expect(head).toContain('url("/auth/theme/logo.png")');
        });

        it('should let an explicit token override the derived one', async () => {
            const head = buildThemeHead({
                version: 1,
                logo: 'assets/logo.svg',
                tokens: { '--authup-account-logo-mark-visibility': 'visible' },
            }, '');

            expect(head).toContain('--authup-account-logo-mark-visibility:visible');
            expect(head).not.toContain('--authup-account-logo-mark-visibility:hidden');
        });

        it('should give dark mode its own logo', async () => {
            // A dark-on-light mark would otherwise disappear against the
            // dark card, since .dark would inherit the light image.
            const head = buildThemeHead({
                version: 1,
                logo: 'assets/logo.svg',
                logoDark: 'assets/logo-dark.svg',
            }, '');

            expect(head).toContain(':root{');
            expect(head).toContain('.dark{');
            expect(head.slice(head.indexOf(':root'), head.indexOf('.dark')))
                .toContain('url("/theme/logo.svg")');
            expect(head.slice(head.indexOf('.dark')))
                .toContain('url("/theme/logo-dark.svg")');
        });

        it('should let dark mode inherit a single logo', async () => {
            const head = buildThemeHead({ version: 1, logo: 'assets/logo.svg' }, '');

            expect(head).not.toContain('.dark{');
        });

        it('should allow overriding only dark mode', async () => {
            // Built-in mark in light, operator image in dark: the
            // mark-visibility flag rides with whichever image is set.
            const head = buildThemeHead({ version: 1, logoDark: 'assets/logo-dark.svg' }, '');

            expect(head).not.toContain(':root{');
            expect(head).toContain('.dark{');
            expect(head).toContain('--authup-auth-logo-mark-visibility:hidden');
        });

        it('should keep an authored dark token over the derived one', async () => {
            const head = buildThemeHead({
                version: 1,
                logoDark: 'assets/logo-dark.svg',
                tokensDark: { '--authup-auth-logo-mark-visibility': 'visible' },
            }, '');

            expect(head).toContain('--authup-auth-logo-mark-visibility:visible');
            expect(head).not.toContain('--authup-auth-logo-mark-visibility:hidden');
        });

        it('should reject a non-image logoDark', async () => {
            await expect(parseThemeManifest(
                { version: 1, logoDark: 'assets/theme.css' },
                'theme.json',
            )).rejects.toThrow();
        });

        it('should emit no logo tokens without a logo', async () => {
            const head = buildThemeHead({ version: 1, tokens: { '--a': 'b' } }, '');

            expect(head).not.toContain('logo-image');
        });

        it.each([
            'assets/theme.css',
            'assets/inter.woff2',
        ])('should reject the non-image logo %s', async (value) => {
            await expect(parseThemeManifest({ version: 1, logo: value }, 'theme.json'))
                .rejects.toThrow();
        });

        it.each([
            'assets/logo.svg',
            'assets/logo.png',
            'assets/brand/logo.webp',
        ])('should accept the image logo %s', async (value) => {
            expect((await parseThemeManifest({ version: 1, logo: value }, 'theme.json')).logo)
                .toEqual(value);
        });
    });

    describe('buildThemeHead (head fragment)', () => {
        it('should append the fragment after everything the manifest emitted', async () => {
            const head = buildThemeHead({
                version: 1,
                tokens: { '--authup-auth-accent': 'red' },
                stylesheet: 'assets/theme.css',
            }, '', '<meta name="x" content="y">');

            expect(head.indexOf('rel="stylesheet"'))
                .toBeLessThan(head.indexOf('<meta name="x"'));
        });

        it('should pass the fragment through verbatim', async () => {
            // Operator-authored markup. A partial sanitizer would be worse
            // than none, because it invites treating fragments as
            // untrusted-safe.
            const fragment = '<script>window.x=1</script>';
            const head = buildThemeHead({ version: 1 }, '', fragment);

            expect(head).toEqual(fragment);
        });

        it('should emit only the fragment when the manifest is empty', async () => {
            expect(buildThemeHead({ version: 1 }, '', '<meta name="a">'))
                .toEqual('<meta name="a">');
        });
    });

    describe('applyTheme', () => {
        const html = '<html><head><title>Authup</title></head><body>x</body></html>';

        it('should be a no-op without a provider', async () => {
            await expect(applyTheme(html, undefined, '')).resolves.toEqual(html);
        });

        it('should be a no-op without a manifest', async () => {
            await expect(applyTheme(html, createProvider(undefined), '')).resolves.toEqual(html);
        });

        it('should inject before </head>', async () => {
            const result = await applyTheme(html, createProvider({
                version: 1,
                tokens: { '--authup-auth-accent': 'red' },
            }), '');

            expect(result).toContain('<style>@layer authup-theme{');
            expect(result.indexOf('@layer authup-theme'))
                .toBeLessThan(result.indexOf('</head>'));
        });

        it('should replace the shell favicon with the theme favicon', async () => {
            const shell = '<html><head><link rel="icon" type="image/svg+xml" href="/assets/favicon-x.svg"><title>Authup</title></head><body>x</body></html>';
            const result = await applyTheme(shell, createProvider({
                version: 1,
                favicon: 'assets/favicon.svg',
            }), '/auth');

            expect(result).not.toContain('favicon-x.svg');
            expect(result.match(/rel="icon"/g)).toHaveLength(1);
            expect(result).toContain('href="/auth/theme/favicon.svg"');
        });

        it('should keep the shell favicon when the theme declares none', async () => {
            const shell = '<html><head><link rel="icon" href="/assets/favicon-x.svg"></head><body>x</body></html>';
            const result = await applyTheme(shell, createProvider({
                version: 1,
                title: 'ACME',
            }), '');

            expect(result).toContain('favicon-x.svg');
        });

        it('should replace the document title', async () => {
            const result = await applyTheme(html, createProvider({
                version: 1,
                title: 'Sign in to ACME',
            }), '');

            expect(result).toContain('<title>Sign in to ACME</title>');
            expect(result).not.toContain('<title>Authup</title>');
        });

        it('should escape the title', async () => {
            const result = await applyTheme(html, createProvider({
                version: 1,
                title: '</title><script>alert(1)</script>',
            }), '');

            expect(result).not.toContain('<script>alert(1)</script>');
            expect(result).toContain('&lt;script&gt;');
        });
    });

    describe('injectHeadContent', () => {
        it('should return the html unchanged when there is no head', async () => {
            expect(injectHeadContent('<p>x</p>', '<style>a{}</style>')).toEqual('<p>x</p>');
        });

        it('should not expand replacement patterns', async () => {
            // A string replacement would expand $' into the template tail.
            const result = injectHeadContent('<head></head>', "<meta content=\"$'$&$`\">");

            expect(result).toEqual("<head><meta content=\"$'$&$`\"></head>");
        });
    });

    describe('removeFaviconLinks', () => {
        it.each([
            '<link rel="icon" href="/a.svg">',
            '<link href="/a.ico" rel="shortcut icon">',
            "<link rel='ICON' type='image/png' href='/a.png' />",
        ])('should remove %s', async (link) => {
            expect(removeFaviconLinks(`<head>${link}<title>x</title></head>`))
                .toEqual('<head><title>x</title></head>');
        });

        it('should keep other links', async () => {
            const html = '<head><link rel="apple-touch-icon" href="/a.png"><link rel="stylesheet" href="/a.css?rel=icon"></head>';

            expect(removeFaviconLinks(html)).toEqual(html);
        });
    });

    describe('stampDocumentTitle', () => {
        it('should replace a title carrying attributes', async () => {
            expect(stampDocumentTitle('<title data-x="1">Authup - Account</title>', 'ACME'))
                .toEqual('<title>ACME</title>');
        });

        it('should not expand replacement patterns', async () => {
            expect(stampDocumentTitle('<title>Authup</title>', "A$'B"))
                .toEqual("<title>A$'B</title>");
        });
    });
});
