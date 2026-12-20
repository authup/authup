#!/usr/bin/env node
/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * Runs the OpenID Foundation conformance suite against the built CLI.
 *
 * The suite runs in docker and plays the relying party, authup runs on the host
 * with a sqlite database, and a browser signs in, since the suite's own one can
 * not render the hosted pages. Every result is compared with expected.json, down
 * to the single warning: a new warning must not hide behind a known one.
 *
 * `--update` writes expected.json from the run instead.
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const SUITE_VERSION = 'release-v5.3.5';
const SUITE_URL = 'https://localhost:8443/';

const AUTHUP_PORT = 4320;
const AUTHUP_INTERNAL_URL = `http://127.0.0.1:${AUTHUP_PORT}/`;
const AUTHUP_URL = 'https://authup.localhost:9443';

const REALM = 'conformance';
const USER = { name: 'foo', password: 'conformance-password' };

const DISCOVERY = { server_metadata: 'discovery' };
const STATIC_CLIENT = { client_registration: 'static_client' };

// One alias, and so one pair of clients, per plan that runs beside another.
const PLANS = [
    {
        name: 'oidcc-config-certification-test-plan',
        alias: 'authup-config',
        variant: {},
    },
    {
        name: 'oidcc-basic-certification-test-plan',
        alias: 'authup-basic',
        variant: { ...DISCOVERY, ...STATIC_CLIENT },
    },
    {
        name: 'oidcc-rp-initiated-logout-certification-test-plan',
        alias: 'authup-rp-logout',
        variant: { ...STATIC_CLIENT, response_type: 'code' },
    },
    {
        name: 'oidcc-backchannel-rp-initiated-logout-certification-test-plan',
        alias: 'authup-backchannel',
        variant: { ...STATIC_CLIENT, response_type: 'code' },
        backchannelLogout: true,
    },
];

const DIRECTORY = import.meta.dirname;
const CLI = path.join(DIRECTORY, '..', '..', 'dist', 'index.mjs');
const EXPECTED = path.join(DIRECTORY, 'expected.json');
const OUTPUT = path.join(DIRECTORY, '..', '..', 'writable', 'conformance');

// The suite and the proxy present certificates made for this run.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
process.removeAllListeners('warning');

function log(message) {
    process.stdout.write(`[conformance] ${message}\n`);
}

async function waitUntil(label, seconds, probe) {
    const end = Date.now() + seconds * 1000;

    while (Date.now() < end) {
        if (await probe()) {
            return;
        }

        await sleep(500);
    }

    throw new Error(`Timed out after ${seconds}s waiting for ${label}.`);
}

function answers(url) {
    return fetch(url).then((response) => response.ok, () => false);
}

async function request(base, method, url, options = {}) {
    const response = await fetch(new URL(url, base), { method, ...options });
    const text = await response.text();

    if (!response.ok) {
        throw new Error(`${method} ${url.split('?')[0]} answered ${response.status}: ${text.slice(0, 400)}`);
    }

    return text ? JSON.parse(text) : undefined;
}

function suite(method, url, body, contentType = 'application/json') {
    return request(SUITE_URL, method, `api/${url}`, { body, headers: { 'content-type': contentType } });
}

// ----------------------------------------------------------
// authup
// ----------------------------------------------------------

function buildSecret(name) {
    return `${name}-secret-0123456789abcdef0123456789`;
}

function buildProvisioning() {
    const clients = PLANS.flatMap((plan) => [1, 2].map((index) => {
        const base = `${SUITE_URL}test/a/${plan.alias}`;
        const name = `${plan.alias}-${index}`;

        return {
            attributes: {
                name,
                authMethod: 'secret',
                secret: buildSecret(name),
                redirectUri: `${base}/callback,${base}/callback?dummy1=lorem&dummy2=ipsum`,
                postLogoutRedirectUri: `${base}/post_logout_redirect`,
                // The plain logout plan fails on a logout call it does not expect.
                ...(plan.backchannelLogout ? { backchannelLogoutUri: `${base}/backchannel_logout` } : {}),
                grantTypes: 'authorization_code refresh_token',
            },
            relations: { globalScopes: ['openid', 'profile', 'email', 'roles'] },
        };
    }));

    return {
        realms: [{
            attributes: { name: REALM },
            relations: {
                clients,
                users: [{
                    attributes: {
                        ...USER,
                        email: 'foo@example.com',
                        emailVerified: true,
                        firstName: 'Foo',
                        lastName: 'Bar',
                        displayName: 'Foo Bar',
                    },
                }],
            },
        }],
    };
}

function spawnAuthup(directory) {
    const provisioning = path.join(directory, 'provisioning');

    fs.mkdirSync(provisioning);
    fs.writeFileSync(path.join(provisioning, 'conformance.json'), JSON.stringify(buildProvisioning()));

    const output = fs.openSync(path.join(OUTPUT, 'authup.log'), 'w');

    return spawn(process.execPath, [CLI, 'start'], {
        cwd: directory,
        stdio: ['ignore', output, output],
        env: {
            ...process.env,
            NODE_ENV: 'development',
            HOST: '0.0.0.0',
            PORT: String(AUTHUP_PORT),
            PUBLIC_URL: AUTHUP_URL,
            INTERNAL_URL: AUTHUP_INTERNAL_URL,
            TRUST_PROXY: '1',
            DB_TYPE: 'better-sqlite3',
            DB_DATABASE: path.join(directory, 'authup.sqlite'),
            LOG_DIRECTORY_PATH: path.join(directory, 'logs'),
            PROVISIONING_DIRECTORY_PATH: provisioning,
            // Every request of the run comes from one address.
            RATE_LIMIT_ANONYMOUS_MAX: '100000',
            RATE_LIMIT_USER_MAX: '100000',
            RATE_LIMIT_CLIENT_MAX: '100000',
        },
    });
}

function isRunning(child) {
    return child.exitCode === null && child.signalCode === null;
}

async function readClientIds() {
    const { access_token: token } = await request(AUTHUP_INTERNAL_URL, 'POST', 'token', {
        body: new URLSearchParams({
            grant_type: 'password',
            username: 'admin',
            password: 'start123',
        }),
    });
    const { data } = await request(AUTHUP_INTERNAL_URL, 'GET', 'clients?page[limit]=50', { headers: { authorization: `Bearer ${token}` } });

    return new Map(data.map((client) => [client.name, client.id]));
}

// ----------------------------------------------------------
// Browser
// ----------------------------------------------------------

const CONFIRM = /^\s*(authorize|continue( as.*)?|sign out)\s*$/i;

/**
 * Visit one url the suite asks for and do what a person would, until the
 * browser is back at the suite or the page offers nothing more to do.
 *
 * @return the last screenshot of a hosted page
 */
async function visit(page, item) {
    let screenshot;

    const capture = async () => {
        screenshot = await page.screenshot({ type: 'jpeg', quality: 60 });
    };
    const isBack = () => page.url().startsWith(SUITE_URL);

    if (item.method === 'POST') {
        await page.goto('about:blank');
        await page.evaluate((target) => {
            const { document } = globalThis;
            const url = new URL(target);
            const form = document.createElement('form');

            form.method = 'post';
            form.action = url.origin + url.pathname;

            for (const [name, value] of url.searchParams) {
                form.append(Object.assign(document.createElement('input'), {
                    type: 'hidden',
                    name,
                    value,
                }));
            }

            document.body.append(form);
            form.submit();
        }, item.url);
        await page.waitForURL((url) => url.protocol === 'https:');
    } else {
        await page.goto(item.url);
    }

    const password = page.locator('input[type=password]');
    const confirm = page.getByRole('button', { name: CONFIRM }).first();

    // A refused step leaves its button in place, so acting is no progress by itself.
    const end = Date.now() + 60_000;

    for (let idle = 0; idle < 12 && Date.now() < end && !isBack(); idle++) {
        // A page replaced mid-step (the redirect back) is the ordinary way out.
        const acted = await (async () => {
            if (await password.isVisible()) {
                await page.waitForLoadState('networkidle');
                await capture();
                await page.locator('input[type=text]').first().fill(USER.name);
                await password.fill(USER.password);
                await page.locator('button[type=submit]').first().click();
                await password.waitFor({ state: 'hidden', timeout: 10_000 });

                return true;
            }

            if (await confirm.isVisible() && await confirm.isEnabled()) {
                await capture();
                await confirm.click();

                return true;
            }

            return false;
        })().catch(() => false);

        if (acted) {
            idle = 0;
        }

        await sleep(250);
    }

    if (isBack()) {
        await page.waitForLoadState('networkidle');
    } else {
        await capture();
    }

    return screenshot;
}

// ----------------------------------------------------------
// Suite
// ----------------------------------------------------------

async function runModule(browser, plan, module) {
    const { id } = await suite('POST', `runner?${new URLSearchParams({
        test: module.testModule,
        plan: plan.id,
        variant: JSON.stringify(module.variant ?? {}),
    })}`);

    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'en-US' });
    const page = await context.newPage();
    const visited = new Set();
    let screenshot;
    // Until the suite has finished, its result is an interim one and proves nothing.
    let result = 'INTERRUPTED';

    try {
        await waitUntil(module.testModule, 120, async () => {
            const info = await suite('GET', `info/${id}`);

            if (info.status === 'FINISHED') {
                result = info.result;

                return true;
            }

            if (info.status !== 'WAITING') {
                return info.status === 'INTERRUPTED';
            }

            const { browser: state } = await suite('GET', `runner/${id}`);
            const next = state.urlsWithMethod.find((item) => !visited.has(item.url));

            if (next) {
                visited.add(next.url);
                await suite('POST', `runner/browser/${id}/visit?${new URLSearchParams({ url: next.url })}`);
                screenshot = await visit(page, next) ?? screenshot;

                return false;
            }

            // A test that shows something to a person waits for a screenshot of it.
            const pending = screenshot ? (await suite('GET', `log/${id}`)).filter((entry) => entry.upload) : [];

            for (const entry of pending) {
                fs.writeFileSync(path.join(OUTPUT, `${module.testModule}.jpg`), screenshot);
                await suite(
                    'POST',
                    `log/${id}/images/${entry.upload}`,
                    `data:image/jpeg;base64,${screenshot.toBase64()}`,
                    'text/plain',
                );
            }

            return false;
        });
    } catch (e) {
        log(`${module.testModule}: ${e.message}`);
        await suite('DELETE', `runner/${id}`).catch(() => undefined);
    } finally {
        await context.close();
    }

    const entries = await suite('GET', `log/${id}`);
    const findings = entries
        .filter((entry) => entry.result === 'WARNING' || entry.result === 'FAILURE')
        .map((entry) => `${entry.src}: ${entry.msg}`.slice(0, 200));

    return { result, findings: [...new Set(findings)].sort() };
}

async function runPlan(browser, plan, clientIds) {
    const [client, client2] = [1, 2].map((index) => {
        const name = `${plan.alias}-${index}`;

        return { client_id: clientIds.get(name), client_secret: buildSecret(name) };
    });
    const { id, modules } = await suite('POST', `plan?${new URLSearchParams({
        planName: plan.name,
        variant: JSON.stringify(plan.variant),
    })}`, JSON.stringify({
        alias: plan.alias,
        description: 'authup',
        server: {
            discoveryUrl: `${AUTHUP_URL}/realms/${REALM}/.well-known/openid-configuration`,
            login_hint: USER.name,
        },
        client,
        client_secret_post: client,
        client2,
    }));

    const results = {};

    // One after the other: the modules of a plan share its callback url.
    for (const module of modules) {
        results[module.testModule] = await runModule(browser, { id }, module);
        log(`${results[module.testModule].result.padEnd(11)} ${module.testModule}`);
    }

    return results;
}

// ----------------------------------------------------------
// Expectations
// ----------------------------------------------------------

/**
 * Only what deviates from a clean pass is written down.
 */
function reduceToDeviations(results) {
    return Object.fromEntries(Object.entries(results).map(([plan, modules]) => [
        plan,
        Object.fromEntries(Object.entries(modules).filter(([, { result }]) => result !== 'PASSED')),
    ]));
}

function findRegressions(expected, results) {
    const output = [];

    for (const [plan, modules] of Object.entries(results)) {
        for (const [name, { result, findings }] of Object.entries(modules)) {
            const known = expected[plan]?.[name] ?? { result: 'PASSED', findings: [] };

            if (result === 'INTERRUPTED' || (result !== 'PASSED' && result !== known.result)) {
                output.push(`${name}: ${result}, expected ${known.result}`);
            }

            for (const finding of findings) {
                if (!known.findings.includes(finding)) {
                    output.push(`${name}: ${finding}`);
                }
            }
        }
    }

    return output;
}

// ----------------------------------------------------------

/**
 * Rejects on a signal, so the cleanup of `main` runs for an aborted run too.
 * The listeners stay: npm passes Ctrl+C on a second time.
 */
function waitForSignal() {
    const promise = new Promise((_resolve, reject) => {
        for (const signal of ['SIGINT', 'SIGTERM']) {
            process.on(signal, () => reject(new Error(`Aborted by ${signal}.`)));
        }
    });

    promise.catch(() => undefined);

    return promise;
}

async function main() {
    if (!fs.existsSync(CLI)) {
        throw new Error('apps/authup is not built. Run `npm run build` first.');
    }

    fs.mkdirSync(OUTPUT, { recursive: true });

    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'authup-conformance-'));
    const compose = (...args) => execFileSync('docker', ['compose', '--progress', 'quiet', '-f', path.join(DIRECTORY, 'compose.yml'), ...args], {
        stdio: ['ignore', 'ignore', 'inherit'],
        env: {
            ...process.env,
            SUITE_VERSION,
            CERTIFICATE_DIRECTORY: directory,
        },
    });

    const aborted = waitForSignal();

    let authup;
    let browser;

    try {
        // its own handlers would exit before the cleanup
        browser = await chromium.launch({ handleSIGINT: false, handleSIGTERM: false });

        execFileSync('openssl', [
            'req',
            '-x509',
            '-nodes',
            '-newkey',
            'rsa:2048',
            '-days',
            '2',
            '-subj',
            '/CN=authup.localhost',
            '-addext',
            'subjectAltName=DNS:authup.localhost',
            '-keyout',
            path.join(directory, 'tls.key'),
            '-out',
            path.join(directory, 'tls.crt'),
        ], { stdio: 'ignore' });

        log(`Starting the suite ${SUITE_VERSION} and authup.`);
        compose('up', '--detach', '--quiet-pull');
        authup = spawnAuthup(directory);

        const run = async () => {
            await waitUntil('authup', 60, () => {
                if (!isRunning(authup)) {
                    throw new Error(`authup exited, see ${path.join(OUTPUT, 'authup.log')}.`);
                }

                return answers(`${AUTHUP_INTERNAL_URL}readyz`);
            });
            await waitUntil('the suite', 180, () => answers(`${SUITE_URL}api/runner/available`));

            const clientIds = await readClientIds();

            return Object.fromEntries(await Promise.all(PLANS.map(async (plan) => [
                plan.name,
                await runPlan(browser, plan, clientIds),
            ])));
        };
        const results = await Promise.race([run(), aborted]);

        fs.writeFileSync(path.join(OUTPUT, 'results.json'), `${JSON.stringify(results, null, 4)}\n`);

        if (process.argv.includes('--update')) {
            fs.writeFileSync(EXPECTED, `${JSON.stringify(reduceToDeviations(results), null, 4)}\n`);
            log('Wrote expected.json.');

            return;
        }

        const regressions = findRegressions(JSON.parse(fs.readFileSync(EXPECTED, 'utf8')), results);

        for (const regression of regressions) {
            log(`REGRESSION ${regression}`);
        }

        log(`${regressions.length} regressions. Screenshots and results: ${OUTPUT}`);
        process.exitCode = regressions.length > 0 ? 1 : 0;
    } finally {
        await browser?.close();

        if (authup && isRunning(authup)) {
            const exited = new Promise((resolve) => {
                authup.once('exit', resolve);
            });

            authup.kill('SIGTERM');
            await exited;
        }

        compose('down', '--volumes');
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

await main();
