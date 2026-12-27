/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serve } from 'routup/node';
import { App, defineCoreHandler } from 'routup';
import { createHandler, resolveConfig } from '../../src/index.ts';
import type { Config } from '../../src/index.ts';

const SHELL = '<!doctype html><html><head><!--preload-links--></head><body><div id="app"><!--app-html--></div></body></html>';

const roots : string[] = [];

/**
 * A substituted console package: `package.json` marks the fake server entry
 * as ESM (the service imports it by its exact `server.js` name), and every
 * other file lands under `dist/`.
 */
async function writeBundle(files: Record<string, string>) : Promise<string> {
    const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'authup-auth-console-'));

    roots.push(root);

    await fs.promises.writeFile(path.join(root, 'package.json'), '{"type":"module"}');

    for (const [name, content] of Object.entries(files)) {
        const file = path.join(root, 'dist', name);

        await fs.promises.mkdir(path.dirname(file), { recursive: true });
        await fs.promises.writeFile(file, content);
    }

    return root;
}

afterAll(async () => {
    await Promise.all(roots.map((root) => fs.promises.rm(root, { recursive: true, force: true })));
});

/**
 * The service renders the BUILT `@authup/client-auth-console` bundle, so
 * this suite needs it built, like every page spec that came before it.
 *
 * `/logout` is the page the service can answer with no backend at all: it
 * drives the end-session call from the browser, so the render is a pure
 * shell. That makes it the honest smoke test for the render plumbing.
 */
describe('createHandler', () => {
    let baseURL : string;
    let server : ReturnType<typeof serve>;
    let config : Config;

    beforeAll(async () => {
        config = await resolveConfig({ publicUrl: 'https://example.com' });

        server = serve(await createHandler(config), { port: 0, silent: true });
        await server.ready();

        baseURL = (server.url ?? '').replace(/\/+$/, '');
        expect(baseURL).toBeTruthy();
    });

    afterAll(async () => {
        // `true` closes active connections, the same rule the module's own
        // teardown follows: a console answers over keep-alive sockets, so
        // waiting for them to go idle means waiting out the client's timeout,
        // which under a loaded parallel run outlasts the hook budget.
        await server.close(true);
    });

    it('should answer the health route', async () => {
        const response = await fetch(`${baseURL}/healthy`);

        expect(response.status).toEqual(200);
    });

    it('should answer /livez and /readyz', async () => {
        const live = await fetch(`${baseURL}/livez`);

        expect(live.status).toEqual(200);
        expect(live.headers.get('cache-control')).toEqual('no-store');
        expect(await live.json()).toEqual({ healthy: true, checks: [] });

        const ready = await fetch(`${baseURL}/readyz`);

        expect(ready.status).toEqual(200);
        expect(ready.headers.get('cache-control')).toEqual('no-store');
        expect(await ready.json()).toEqual({ healthy: true, checks: [{ name: 'shutdown', ok: true }] });
    });

    it('should render the logout page with no backend', async () => {
        const response = await fetch(`${baseURL}/logout`);

        expect(response.status).toEqual(200);
        expect(response.headers.get('content-type')).toContain('text/html');

        // the console pages are login surfaces: framing denied, never cached
        expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
        expect(response.headers.get('x-frame-options')).toEqual('DENY');
        expect(response.headers.get('cache-control')).toEqual('no-store');
        expect(response.headers.get('vary')).toContain('cookie');

        const body = await response.text();

        // the shell was rendered, not merely served
        expect(body).toContain('<div id="app">');

        // one file per weight and alphabet: the browser picks, nothing is preloaded
        expect(body).not.toContain('as="font"');
        expect(body).not.toContain('<!--app-html-->');

        // the payload names the API, not this service, because the console
        // derives its http client and its cookie path from it
        expect(body).toContain('"baseURL":"https://example.com"');
        expect(body).toContain('"basePath":"/console/auth"');
    });

    it('should open in the language the RP named', async () => {
        const body = await (await fetch(`${baseURL}/logout?ui_locales=fr-CA fr`)).text();

        expect(body).toContain('<html lang="fr-CA"');
        expect(body).toContain('"locale":"fr-CA"');
    });

    it('should let a choice made here outrank the language the RP named', async () => {
        const response = await fetch(`${baseURL}/logout?ui_locales=fr`, { headers: { cookie: 'vc-locale=de' } });
        const body = await response.text();

        expect(body).toContain('<html lang="de"');
    });

    it('should take the RP language while the visitor has chosen none here', async () => {
        // `auto` is what @vuecs/locale leaves in the cookie until the
        // switcher writes a tag, so it means "no choice", not "English"
        const response = await fetch(`${baseURL}/logout?ui_locales=fr`, { headers: { cookie: 'vc-locale=auto' } });

        expect(await response.text()).toContain('<html lang="fr"');
    });

    it('should hand the browser languages to the page without choosing one', async () => {
        const body = await (await fetch(`${baseURL}/logout`, { headers: { 'accept-language': 'pt-BR, de;q=0.8' } })).text();

        expect(body).toContain('"languages":["pt-BR","de"]');
        // a locale reads as a choice, which the first sign-in stores on the account
        expect(body).not.toContain('"locale":"');
    });

    it('should open in the color mode the RP named', async () => {
        const body = await (await fetch(`${baseURL}/logout?ui_color_mode=dark`)).text();

        expect(body).toContain('class="dark"');
        expect(body).toContain('"colorMode":"dark"');
    });

    it('should let a color mode toggled here outrank the one the RP named', async () => {
        const response = await fetch(`${baseURL}/logout?ui_color_mode=dark`, { headers: { cookie: 'vc-color-mode=light' } });

        expect(await response.text()).not.toContain('class="dark"');
    });

    it('should drop a color mode outside the closed set', async () => {
        const body = await (await fetch(`${baseURL}/logout?ui_color_mode=purple`)).text();

        expect(body).not.toContain('purple');
    });

    it('should serve an asset the shell references', async () => {
        const body = await (await fetch(`${baseURL}/logout`)).text();

        const match = body.match(/src="([^"]*\/assets\/[^"]+\.js)"/);

        expect(match).toBeTruthy();

        // the href is public-path shaped; the proxy strips the service's own
        // prefix, so the service itself serves it under /assets
        const assetPath = match![1].replace('/console/auth', '');
        const asset = await fetch(`${baseURL}${assetPath}`);

        expect(asset.status).toEqual(200);
        expect(asset.headers.get('content-type')).toContain('javascript');
        // every name carries a content hash, so a new build means new names
        expect(asset.headers.get('cache-control')).toEqual('public,max-age=31536000,immutable');
    });

    it('does not share the resolved bundle between two handlers', async () => {
        // the suite handler has rendered already; once more so the order of
        // the tests above cannot decide what a shared cache would hold
        await (await fetch(`${baseURL}/logout`)).text();

        const root = await writeBundle({
            'client/index.html': SHELL,
            'client/.vite/ssr-manifest.json': '{}',
            'server/server.js': 'export const CONTRACT_VERSION = 6; export async function render() { return ["substituted-bundle", ""]; }',
        });

        const second = serve(
            await createHandler(await resolveConfig({ publicUrl: 'https://example.com', path: root })),
            { port: 0, silent: true },
        );

        await second.ready();

        try {
            const url = (second.url ?? '').replace(/\/+$/, '');

            expect(await (await fetch(`${url}/logout`)).text()).toContain('substituted-bundle');
            expect(await (await fetch(`${baseURL}/logout`)).text()).not.toContain('substituted-bundle');
        } finally {
            await second.close(true);
        }
    });

    it('renders through a substituted render function', async () => {
        const seen : string[] = [];

        const substituted = await createHandler(
            config,
            undefined,
            async (event, _config, ctx) => {
                seen.push(ctx.url);

                return `<!doctype html><html><body>substituted:${ctx.url}</body></html>`;
            },
        );

        const local = serve(substituted, { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/logout`);

            expect(response.status).toEqual(200);
            expect(await response.text()).toContain('substituted:/logout');
            expect(seen).toEqual(['/logout']);
        } finally {
            await local.close(true);
        }
    });
});

/**
 * A substituted package is a trust boundary the operator crossed on purpose,
 * so the one thing the service can check for them, the render contract, is
 * checked at boot rather than failing per request on `/authorize`.
 */
describe('createHandler bundle contract', () => {
    it('refuses a bundle built against another contract version', async () => {
        const root = await writeBundle({
            'client/index.html': SHELL,
            'server/server.js': 'export const CONTRACT_VERSION = 3; export async function render() { return ["", ""]; }',
        });

        await expect(createHandler(await resolveConfig({ publicUrl: 'https://example.com', path: root })))
            .rejects.toThrow(/render-contract version 3, but this service requires 6/);
    });

    it('reads a bundle without the export as version 1', async () => {
        const root = await writeBundle({
            'client/index.html': SHELL,
            'server/server.js': 'export async function render() { return ["", ""]; }',
        });

        await expect(createHandler(await resolveConfig({ publicUrl: 'https://example.com', path: root })))
            .rejects.toThrow(/render-contract version 1/);
    });

    it('answers the actionable error per request for a half-built bundle', async () => {
    // a client build without the server entry is not a bundle: boot
    // succeeds, and every page names what is missing instead of a raw
    // loader failure
        const root = await writeBundle({ 'client/index.html': SHELL });

        const local = serve(
            await createHandler(await resolveConfig({ publicUrl: 'https://example.com', path: root })),
            { port: 0, silent: true },
        );

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/logout`);

            expect(response.status).toEqual(500);
            expect(await response.text()).toContain('not built or installed');
        } finally {
            await local.close(true);
        }
    });
});

/**
 * The regression behind #3550. This is the ONE console that fetches
 * server-side, and it fetched against `publicUrl`, the address a BROWSER
 * reaches the deployment at. A container published as `-p 3001:3000` makes
 * the two different answers, nothing listens on the public port inside, and
 * every hosted auth page answered 502 while `/logout` -- which drives its own
 * call from the browser -- still rendered.
 */
const CLOSED_REALM_ID = '44444444-4444-4444-8444-444444444444';
const UNKNOWN_REALM_ID = '55555555-5555-4555-9555-555555555555';

describe('createHandler server-side fetch', () => {
    let api : ReturnType<typeof serve>;
    let apiURL : string;
    const seen : string[] = [];

    beforeAll(async () => {
        const app = new App();

        app.use(defineCoreHandler({
            method: 'get',
            path: '/.well-known/authup-configuration',
            fn: (event) => {
                seen.push(new URL(event.request.url).pathname);

                return {
                    version: '0.0.0',
                    date: '2026-01-01',
                    publicUrl: 'https://example.com',
                    features: {
                        registration: true,
                        passwordRecovery: true,
                        emailVerification: false,
                        accountConsole: true,
                        adminConsole: false,
                    },
                    endpoints: {
                        openidConfiguration: 'https://example.com/.well-known/openid-configuration',
                        authupConfiguration: 'https://example.com/.well-known/authup-configuration',
                        realms: 'https://example.com/realms',
                        docs: null,
                        openapi: null,
                    },
                    consoles: {
                        admin: null,
                        account: 'https://example.com/console/account',
                        auth: 'https://example.com/console/auth',
                    },
                };
            },
        }));

        app.use(defineCoreHandler({
            method: 'get',
            path: '/authorize/info',
            fn: () => ({}),
        }));

        app.use(defineCoreHandler({
            method: 'get',
            path: '/realms/:id',
            fn: (event) => {
                seen.push(new URL(event.request.url).pathname);

                if (event.params.id === UNKNOWN_REALM_ID) {
                    event.response.status = 404;

                    return { code: 'entity_not_found' };
                }

                return {
                    data: { id: event.params.id, name: 'master' },
                    meta: {
                        features: {
                            registrationEnabled: event.params.id !== CLOSED_REALM_ID,
                            passwordRecoveryEnabled: true,
                            emailVerificationEnabled: false,
                        },
                    },
                };
            },
        }));

        api = serve(app, { port: 0, silent: true });
        await api.ready();

        apiURL = (api.url ?? '').replace(/\/+$/, '');
        expect(apiURL).toBeTruthy();
    });

    afterAll(async () => {
        await api.close(true);
    });

    it('should default apiInternalUrl to the public url', async () => {
        // one address for both sides is the ordinary deployment, and it stays
        // configuration-free
        const config = await resolveConfig({ publicUrl: 'https://example.com' });

        expect(config.apiInternalUrl).toEqual(config.apiUrl);
    });

    it('should take apiInternalUrl from the documents internalUrl', async () => {
        // the kubernetes case: the render reaches the API on the cluster
        // network while the browser keeps the ingress address
        const config = await resolveConfig({
            publicUrl: 'https://idp.example.com',
            internalUrl: 'http://authup.authup.svc:3000',
        });

        expect(config.apiUrl).toEqual('https://idp.example.com');
        expect(config.apiInternalUrl).toEqual('http://authup.authup.svc:3000');
    });

    it('should hand the render the access token on /authorize only, never the refresh token', async () => {
        const root = await writeBundle({
            'client/index.html': SHELL,
            'client/.vite/ssr-manifest.json': '{}',
            'server/server.js': 'export const CONTRACT_VERSION = 6; ' +
                'export async function render(ctx) { ' +
                'return [`render:${JSON.stringify(ctx.cookies)}:${typeof ctx.httpClient}`, ""]; }',
        });

        const local = serve(await createHandler({
            ...await resolveConfig({ publicUrl: 'https://example.com', path: root }),
            apiInternalUrl: apiURL,
        }), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const headers = { cookie: 'access_token=at-1; refresh_token=rt-1' };

            expect(await (await fetch(`${url}/authorize`, { headers })).text())
                .toContain('render:{"access_token":"at-1"}:object');
            expect(await (await fetch(`${url}/password-forgot`, { headers })).text())
                .toContain('render:{}:object');
        } finally {
            await local.close(true);
        }
    });

    it('should dispatch against apiInternalUrl and still hand the browser the public one', async () => {
        // the shape a port mapping produces, and nothing weaker reproduces
        // it: the published port is a real address the browser reaches and
        // one that nothing listens on HERE, so a server-side call to it is
        // refused. A merely wrong-but-answering public url renders a page
        // built from garbage instead of failing.
        const config = {
            ...await resolveConfig({ publicUrl: 'http://127.0.0.1:1' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            // a workflow page, because it is gated on the feature flags this
            // service reads over HTTP: unlike /logout it cannot render
            // without reaching the API, so before the fix this answered 502
            const response = await fetch(`${url}/password-forgot`);

            expect(response.status).toEqual(200);
            expect(seen).toContain('/.well-known/authup-configuration');
            // no realm named: the page shows the master realm's settings,
            // the realm the workflow services fall back to
            expect(seen).toContain('/realms/master');

            const body = await response.text();

            expect(body).toContain('<div id="app">');
            // the payload is the BROWSER's, so it keeps naming the public
            // address: repointing it at the internal one is the fix that
            // would break every client-side call the page makes
            expect(body).toContain('"baseURL":"http://127.0.0.1:1"');
            expect(body).not.toContain(apiURL);
        } finally {
            await local.close(true);
        }
    });

    it('should not name the internal address when it cannot be reached', async () => {
        // this service registers no error middleware, so routup answers with
        // the error's own message, and hapic puts the resolved request URL in
        // it. On a split deployment that URL names a service on the
        // operator's network, and this page is the public login surface.
        // a refused port rather than an unresolvable name, so the failure is
        // immediate; what matters is that the value appears in the message
        // hapic builds, not how the connection failed
        const internal = 'http://127.0.0.1:1';
        const config = {
            ...await resolveConfig({ publicUrl: 'https://idp.example.com' }),
            apiInternalUrl: internal,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');

            for (const page of ['/authorize', '/password-forgot']) {
                const response = await fetch(`${url}${page}`);

                expect(response.status).toEqual(500);


                const body = await response.text();

                expect(body).not.toContain(internal);
                expect(body).not.toContain('127.0.0.1:1');
            }
        } finally {
            await local.close(true);
        }
    });

    it('should hand the render a client based on the public url that dials the internal one', async () => {
        // the render turns urls derived from the client's base into markup,
        // and hydration does not correct an attribute: based on the internal
        // address, the identity provider buttons pointed at 127.0.0.1:3000
        const root = await writeBundle({
            'client/index.html': SHELL,
            'client/.vite/ssr-manifest.json': '{}',
            'server/server.js': 'export const CONTRACT_VERSION = 6; ' +
                'export async function render(ctx) { ' +
                'await ctx.httpClient.status.get(); ' +
                'return [`render:${ctx.httpClient.getBaseURL()}|' +
                '${ctx.httpClient.identityProvider.getAuthorizeUri("11111111-1111-1111-1111-111111111111")}`, ""]; }',
        });

        seen.length = 0;

        const local = serve(await createHandler({
            ...await resolveConfig({ publicUrl: 'https://idp.example.com/auth', path: root }),
            apiInternalUrl: apiURL,
        }), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/logout`);

            expect(response.status).toEqual(200);

            const body = await response.text();

            expect(body).toContain('render:https://idp.example.com/auth|' +
                'https://idp.example.com/auth/identity-providers/11111111-1111-1111-1111-111111111111/authorize-out');
            expect(body).not.toContain(apiURL);
            expect(seen).toContain('/.well-known/authup-configuration');
        } finally {
            await local.close(true);
        }
    });

    it('should not name the internal address when a call inside the render fails', async () => {
        // a failure raised inside the render never passes through
        // failWithoutAddress, so the message routup serves is hapic's own
        const internal = 'http://127.0.0.1:1';
        const root = await writeBundle({
            'client/index.html': SHELL,
            'client/.vite/ssr-manifest.json': '{}',
            'server/server.js': 'export const CONTRACT_VERSION = 6; ' +
                'export async function render(ctx) { await ctx.httpClient.status.get(); return ["", ""]; }',
        });

        const local = serve(await createHandler({
            ...await resolveConfig({ publicUrl: 'https://idp.example.com', path: root }),
            apiInternalUrl: internal,
        }), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/logout`);

            expect(response.status).toEqual(500);

            const body = await response.text();

            expect(body).not.toContain(internal);
            expect(body).not.toContain('127.0.0.1:1');
        } finally {
            await local.close(true);
        }
    });

    it('should point the identity provider buttons at the public url', async () => {
        // the reported symptom, through the built bundle: the login form of
        // /authorize renders the realm's providers server-side
        const providerId = '22222222-2222-2222-2222-222222222222';
        const realmId = '33333333-3333-3333-3333-333333333333';
        const clientId = '44444444-4444-4444-8444-444444444444';
        const requested : string[] = [];

        const app = new App();

        app.use(defineCoreHandler({
            method: 'get',
            path: '/authorize/info',
            fn: () => ({
                codeRequest: {
                    response_type: 'code',
                    client_id: clientId,
                    realm_id: realmId,
                    redirect_uri: 'https://app.example.com/cb',
                    scope: 'openid',
                    state: 'state',
                },
                client: {
                    id: clientId,
                    name: 'app',
                    displayName: null,
                    builtIn: false,
                    createdAt: '2026-01-01T00:00:00.000Z',
                },
                realm: {
                    id: realmId,
                    name: 'master',
                    displayName: null,
                },
                scopes: [],
                redirectUriVerified: true,
                features: {
                    registration: false,
                    passwordRecovery: false,
                    emailVerification: false,
                },
                requestPath: '/authorize',
            }),
        }));
        app.use(defineCoreHandler({
            method: 'get',
            path: '/identity-providers',
            fn: (event) => {
                requested.push(new URL(event.request.url).pathname);

                return {
                    data: [{
                        id: providerId,
                        name: 'corp',
                        displayName: 'Corp',
                        protocol: 'oauth2',
                        enabled: true,
                        realmId,
                    }],
                    meta: { total: 1 },
                };
            },
        }));
        app.use(defineCoreHandler({
            fn: (event) => {
                requested.push(new URL(event.request.url).pathname);

                return { data: [], meta: { total: 0 } };
            },
        }));

        const stub = serve(app, { port: 0, silent: true });

        await stub.ready();

        const stubURL = (stub.url ?? '').replace(/\/+$/, '');

        const local = serve(await createHandler({
            // unreachable, so any request escaping to the public address fails
            // the render instead of passing unnoticed
            ...await resolveConfig({ publicUrl: 'https://idp.example.com/auth' }),
            apiInternalUrl: stubURL,
        }), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/authorize?client_id=${clientId}`);

            expect(response.status).toEqual(200);

            const body = await response.text();

            expect(requested).toContain('/identity-providers');
            expect(body).toContain(
                `href="https://idp.example.com/auth/identity-providers/${providerId}/authorize-out?codeRequest=`,
            );
            expect(body).not.toContain(stubURL);
            expect(body).not.toContain('127.0.0.1');
        } finally {
            await local.close(true);
            await stub.close(true);
        }
    });

    it('should render the device page with the normalized user code', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/device?user_code=bcdf-ghjk`);

            expect(response.status).toEqual(200);
            expect(response.headers.get('content-type')).toContain('text/html');
            expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
            expect(response.headers.get('x-frame-options')).toEqual('DENY');
            expect(response.headers.get('cache-control')).toEqual('no-store');

            const body = await response.text();

            expect(body).toContain('<div id="app">');
            expect(body).not.toContain('<!--app-html-->');
            expect(body).toContain('"userCode":"BCDFGHJK"');
            expect(body).toContain('"baseURL":"https://example.com"');
        } finally {
            await local.close(true);
        }
    });

    it('should render the device page with the flags of the realm the link names', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/device?realmId=${CLOSED_REALM_ID}&user_code=bcdf-ghjk`);

            expect(response.status).toEqual(200);
            expect(seen).toContain(`/realms/${CLOSED_REALM_ID}`);

            const body = await response.text();

            expect(body).toContain('"registration":false');
            expect(body).toContain(`"realmId":"${CLOSED_REALM_ID}"`);
        } finally {
            await local.close(true);
        }
    });

    it('should render the device page with the deployment flags for an unknown or missing realm', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');

            const unknown = await fetch(`${url}/device?realmId=${UNKNOWN_REALM_ID}`);

            expect(unknown.status).toEqual(200);
            expect(seen).toContain(`/realms/${UNKNOWN_REALM_ID}`);
            expect(await unknown.text()).toContain('"registration":true');

            const bare = await fetch(`${url}/device`);
            const bareBody = await bare.text();

            expect(bare.status).toEqual(200);
            expect(bareBody).toContain('"registration":true');
            expect(bareBody).not.toContain('"realmId"');
        } finally {
            await local.close(true);
        }
    });

    it('should neither read nor render a realm id that is not a uuid', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const injected = encodeURIComponent('../users/</script><script>alert(1)</script>');
            const response = await fetch(`${url}/device?realmId=${injected}`);

            expect(response.status).toEqual(200);
            expect(seen.some((entry) => entry.includes('alert'))).toBe(false);

            const body = await response.text();

            expect(body).not.toContain('"realmId"');
            expect(body).not.toContain('alert(1)');
        } finally {
            await local.close(true);
        }
    });

    it('should render the landing page from the deployment status', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const response = await fetch(`${url}/`);

            expect(response.status).toEqual(200);
            expect(response.headers.get('content-type')).toContain('text/html');

            const body = await response.text();

            expect(body).toContain('<div id="app">');
            expect(body).toContain('href="https://example.com/console/account"');
            expect(body).toContain('href="https://example.com/.well-known/openid-configuration"');
            expect(body).not.toContain('/console/admin');
            expect(body).not.toContain('"date"');
        } finally {
            await local.close(true);
        }
    });

    it('should hand the provider hint and the refusal marker to the device page', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const provider = '2b05eb6e-8a0b-4a7f-9b0f-0f0c1bb4f7a1';
            const response = await fetch(
                `${url}/device?user_code=bcdf-ghjk&provider=${provider}&error=access_denied`,
            );

            expect(response.status).toEqual(200);

            const body = await response.text();

            expect(body).toContain('"userCode":"BCDFGHJK"');
            expect(body).toContain(`"federatedLogin":{"providerId":"${provider}"}`);
            expect(body).toContain('"error":"access_denied"');
        } finally {
            await local.close(true);
        }
    });

    it('should drop a provider hint that is not a uuid and a marker outside the closed set', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            // eslint-disable-next-line no-script-url -- the shape a non-uuid hint must not reach the page as
            const provider = encodeURIComponent('javascript:alert(1)');
            const marker = encodeURIComponent('<script>alert(2)</script>');
            const response = await fetch(
                `${url}/device?user_code=bcdf-ghjk&provider=${provider}&error=${marker}`,
            );

            expect(response.status).toEqual(200);

            const body = await response.text();

            expect(body).toContain('"userCode":"BCDFGHJK"');
            expect(body).not.toContain('"federatedLogin"');
            expect(body).not.toContain('"error":');
            expect(body).not.toContain('alert(1)');
            expect(body).not.toContain('alert(2)');
        } finally {
            await local.close(true);
        }
    });

    it('should render nothing for a user code that is not a bounded alphanumeric string', async () => {
        const config = {
            ...await resolveConfig({ publicUrl: 'https://example.com' }),
            apiInternalUrl: apiURL,
        };

        const local = serve(await createHandler(config), { port: 0, silent: true });

        await local.ready();

        try {
            const url = (local.url ?? '').replace(/\/+$/, '');
            const injected = encodeURIComponent('</script><script>alert(1)</script>');
            const response = await fetch(`${url}/device?user_code=${injected}`);

            expect(response.status).toEqual(200);

            const body = await response.text();

            expect(body).toContain('<div id="app">');
            expect(body).not.toContain('"userCode"');
            expect(body).not.toContain('alert(1)');
        } finally {
            await local.close(true);
        }
    });
});
