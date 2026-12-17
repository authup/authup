/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { InternalError } from '@authup/errors';
import { useRequestCookie } from '@routup/basic/cookie';
import { createHash } from 'node:crypto';
import type { IAppEvent } from 'routup';
import { COLOR_MODE_COOKIE, LOCALE_COOKIE } from './constants.ts';
import type { StaticConsoleCSP, StaticConsoleCSPOptions, UIClientPreferences } from './types.ts';

/**
 * Mirror @vuecs/nuxt's SSR plugins: resolve the shared cookies server-side
 * so the HTML shell already carries the `.dark`/`.light` class and lang
 * attribute (no flash) and the client app hydrates from the same values.
 * The cookies are shared between every console on the origin.
 */
export function readUIClientPreferences(event: IAppEvent) : UIClientPreferences {
    return {
        locale: useRequestCookie(event, LOCALE_COOKIE),
        colorMode: useRequestCookie(event, COLOR_MODE_COOKIE),
    };
}

/**
 * Stamp the resolved preferences onto the opening `<html>` tag. Matched by
 * pattern rather than an exact literal, so a reformatted tag / dev-mode
 * transformIndexHtml rewrite still gets the lang + color-mode attributes
 * (no silent FOUC).
 */
export function stampHtmlAttributes(html: string, preferences: UIClientPreferences) : string {
    let htmlAttrs = 'lang="en"';

    if (preferences.locale && /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]+)*$/.test(preferences.locale)) {
        htmlAttrs = `lang="${preferences.locale}"`;
    }

    if (preferences.colorMode === 'dark' || preferences.colorMode === 'light') {
        htmlAttrs += ` class="${preferences.colorMode}"`;
    }

    return html.replace(/<html\b[^>]*>/i, () => `<html ${htmlAttrs}>`);
}

/**
 * Replace a template marker (`<!--app-html-->`, `<!--account-config-->`, ...)
 * with a rendered value.
 *
 * The replacement is passed as a FUNCTION on purpose. A string replacement
 * expands the `$&`, `` $` ``, `$'` and `$$` patterns, so a `$'` anywhere in
 * the value splices the template's own text back into the page. The values
 * spliced here carry raw request input (the SSR hydration payload reflects
 * query parameters), which made `?token=$'` return a page whose inline
 * payload script was no longer valid JavaScript. Escaping cannot prevent
 * this: the expansion happens after the value was built.
 */
export function replaceTemplateMarker(html: string, marker: string, value: string) : string {
    return html.replace(marker, () => value);
}

/**
 * Insert markup immediately before `</head>`.
 *
 * Deliberately not a template marker: injecting at the closing tag works
 * against console bundles that were built BEFORE this feature existed, so
 * a console service never silently loses theming when it runs against an
 * older console package. A shell without a `</head>` is returned unchanged.
 *
 * Function-replacement form for the same reason as replaceTemplateMarker.
 */
export function injectHeadContent(html: string, content: string) : string {
    if (!content) {
        return html;
    }

    const index = html.toLowerCase().indexOf('</head>');

    if (index === -1) {
        return html;
    }

    return html.slice(0, index) + content + html.slice(index);
}

/**
 * Remove every favicon link (`rel="icon"` / `rel="shortcut icon"`) from a
 * document, so a replacement is the only one left: with several, which one
 * a browser shows is its own choice.
 */
export function removeFaviconLinks(html: string) : string {
    return html.replace(/<link\b(?=[^>]*\srel\s*=\s*["']?(?:shortcut\s+)?icon["'\s>/])[^>]*>\s*/gi, '');
}

/**
 * Replace the document title. The value must already be HTML-escaped by
 * the caller; matched by pattern so a reformatted tag still hits.
 */
export function stampDocumentTitle(html: string, title: string) : string {
    return html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, () => `<title>${title}</title>`);
}

/**
 * The policy a page gets when its caller names none: framing only, since a
 * page with inline scripts of its own (the auth console's hydration payload)
 * cannot be restricted without knowing them.
 */
export const UI_PAGE_CSP_DEFAULT = 'frame-ancestors \'none\'';

/**
 * Characters that would end a source expression or the directive itself:
 * whitespace separates sources, `;` directives, `,` whole policies, and a
 * quote opens a keyword or hash source such as `'unsafe-inline'`. Anything
 * but printable ASCII is no source either, and a header may refuse it.
 */
const CSP_SOURCE_FORBIDDEN = /[^\x21-\x7E]|[;,'"]/;

/**
 * The quoted keywords a source list may carry. No hash or nonce: the kit
 * names the one inline script itself.
 */
const CSP_SOURCE_KEYWORDS = ['\'self\'', '\'unsafe-inline\''];

function assertSource(source: string, label: string, keywords: string[] = []) : void {
    if (!keywords.includes(source) && (!source || CSP_SOURCE_FORBIDDEN.test(source))) {
        throw new InternalError(`The ${label} ${JSON.stringify(source)} is not a valid content security policy source.`);
    }
}

function buildOriginDirective(name: string, origins: string[]) : string {
    origins.forEach((origin) => assertSource(origin, 'origin'));

    return [name, '\'self\'', ...origins].join(' ');
}

function buildSourceDirective(name: string, sources: string[]) : string {
    sources.forEach((source) => assertSource(source, 'source', CSP_SOURCE_KEYWORDS));

    return [name, ...(sources.length > 0 ? sources : ['\'none\''])].join(' ');
}

/**
 * Validate the sources of a shell policy once, when the handler is built, so
 * a misconfigured one fails the boot instead of every page request. `serve`
 * takes only the result.
 */
export function defineStaticConsoleCSP(options: StaticConsoleCSPOptions = {}) : StaticConsoleCSP {
    const origins = options.origins ?? [];

    const directives = [
        buildOriginDirective('connect-src', origins),
        buildOriginDirective('form-action', options.formOrigins ?? origins),
    ];

    const lists : [string, string[] | undefined][] = [
        ['default-src', options.defaultSrc],
        ['style-src', options.styles],
        ['img-src', options.images],
        ['font-src', options.fonts],
    ];

    for (const [name, sources] of lists) {
        if (sources) {
            directives.push(buildSourceDirective(name, sources));
        }
    }

    return Object.freeze({ directives: Object.freeze(directives) });
}

/**
 * The policy for a shell whose only inline script is known: scripts from the
 * own origin plus that one script by hash (`inlineScript` must be the exact
 * served text between `<script>` and `</script>`), requests and form posts to
 * the own origin plus the validated ones, no plugins, no `<base>`, no
 * framing.
 *
 * Styles, images and fonts stay unrestricted unless the caller names their
 * sources: the theme splices an inline `<style>` and its assets may come from
 * anywhere the operator points them.
 */
export function buildShellContentSecurityPolicy(inlineScript: string, csp: StaticConsoleCSP) : string {
    const hash = createHash('sha256')
        .update(inlineScript, 'utf8')
        .digest('base64');

    return [
        `script-src 'self' 'sha256-${hash}'`,
        ...csp.directives,
        'object-src \'none\'',
        'base-uri \'none\'',
        UI_PAGE_CSP_DEFAULT,
    ].join('; ');
}

/**
 * Response headers every served console page shares.
 *
 * Clickjacking guard: the pages mutate state behind explicit clicks and
 * hydrate first-party session state, so framing them would make
 * click-gating defeatable via overlay attacks. Deny embedding entirely
 * (iframe-based silent renew is therefore unsupported). The URLs routinely
 * carry sensitive query params (id_token_hint, code, redirect, state), so
 * never leak them via Referer.
 */
export function applyUIPageHeaders(
    event: IAppEvent,
    contentSecurityPolicy: string = UI_PAGE_CSP_DEFAULT,
) : void {
    event.response.headers.set('content-type', 'text/html; charset=utf-8');
    // The shell is stamped from the vc-locale / vc-color-mode cookies, so
    // it genuinely varies by them. It carried no Vary header at all.
    event.response.headers.set('vary', 'cookie');
    event.response.headers.set('content-security-policy', contentSecurityPolicy);
    event.response.headers.set('x-frame-options', 'DENY');
    event.response.headers.set('referrer-policy', 'no-referrer');
    // Login pages, and the federated callback's interstitial carries a
    // fresh authorization code in its payload.
    event.response.headers.set('cache-control', 'no-store');
}

/**
 * Point the bundle's asset references at where they are actually served.
 *
 * A console bundle emits its `src`/`href` attributes against a FIXED vite
 * base (`/console/admin/`, `/console/auth/`), decided when the bundle was
 * built and unrelated to where the thing serving it is published. So the
 * base is REPLACED rather than prepended to, and the caller says what it is
 * replaced with, because only the caller knows where it mounted the assets.
 *
 * Prepending happens to work while the server publishes the console at
 * exactly that vite base, which is the default. It breaks the moment it does
 * not: a service at `/login` would emit `/login/console/auth/assets/...`, and
 * once the proxy strips `/login` the request arrives as
 * `/console/auth/assets/...`, which nothing serves.
 */
export function rebaseAssetURLs(html: string, viteBase: string, assetBasePath: string) : string {
    return html.replace(
        new RegExp(`(src|href)="${RegExp.escape(viteBase)}`, 'g'),
        (_match, attribute) => `${attribute}="${assetBasePath}`,
    );
}

/**
 * Escape characters that would otherwise let a value break out of an inline
 * `<script>` context (`</script>`) or terminate the JS string literal via
 * the U+2028/U+2029 line separators. Every window-global config/payload a
 * console page inlines must pass through this. Never rely on the VALUES
 * staying benign.
 */
export function serializeInlineScriptJSON(value: unknown) : string {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}
