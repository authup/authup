/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { UnauthorizedError } from '@authup/errors';
import { JWTError, OAuth2ClientError } from '@authup/specs';
import { App, defineCoreHandler } from 'routup';
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { registerErrorMiddleware } from '../../../../../../src/adapters/http/middleware/built-in/error.ts';
import {
    RATE_LIMIT_FAILED_AUTHENTICATION_MAX,
    registerIdentityRateLimitMiddleware,
    registerRateLimitMiddleware,
} from '../../../../../../src/adapters/http/middleware/built-in/rate-limit.ts';
import { setRequestBodyToken, setRequestIdentity } from '../../../../../../src/adapters/http/request/index.ts';

// `getRequestIP` reads the socket address off the request, which `App.fetch`
// leaves unset — so the caller under test is spelled by attaching it.
function createRequest(ip: string, headers?: Record<string, string>) {
    return Object.assign(new Request('http://server.test/authorize/info', { headers }), { ip });
}

const BUDGETS = {
    anonymous: 1200,
    user: 6000,
    client: 300_000,
};

// A stand-in for the authorization middleware: an `x-user` or `x-client`
// header names the authenticated identity.
function registerIdentityStandIn(app: App) {
    app.use(defineCoreHandler((event) => {
        const user = event.request.headers.get('x-user');

        if (user) {
            setRequestIdentity(event, { type: 'user', data: { id: user, name: user } } as any);
        }

        const client = event.request.headers.get('x-client');

        if (client) {
            setRequestIdentity(event, { type: 'client', data: { id: client, name: client } } as any);
        }

        return event.next();
    }));
}

// Both stages, with the identity stand-in between them. `max: 2` only
// shortens the second stage's burst (the first counts failed
// authentications alone, and these requests succeed); the mechanism is the
// same at the real thresholds, and the caller-supplied value also proves the
// default `skip` survives the merge and that a numeric `max` replaces every
// budget.
function createApp(options: ConstructorParameters<typeof App>[0] = {}) {
    const app = new App(options);

    registerRateLimitMiddleware(app);
    registerIdentityStandIn(app);
    registerIdentityRateLimitMiddleware(app, BUDGETS, { max: 2 });
    app.get('/authorize/info', defineCoreHandler(() => 'ok'));

    return app;
}

async function burst(app: App, ip: string, count: number) {
    const statuses : number[] = [];

    for (let i = 0; i < count; i++) {
        statuses.push((await app.fetch(createRequest(ip))).status);
    }

    return statuses;
}

describe('registerRateLimitMiddleware', () => {
    it('should not 429 the loopback caller after another client exhausts its quota', async () => {
        const app = createApp();

        await burst(app, '203.0.113.7', 3);

        // The deployment renders its hosted auth pages through an internal
        // client on loopback, so those must keep answering whatever any
        // visitor did — and however many of them there are.
        expect(await burst(app, '127.0.0.1', 5)).toEqual([200, 200, 200, 200, 200]);
    });

    it.each([
        '127.0.0.1',
        '127.13.37.1',
        '::1',
        '::ffff:127.0.0.1',
    ])('should never count the loopback address %s', async (ip) => {
        expect(await burst(createApp(), ip, 3)).toEqual([200, 200, 200]);
    });

    it.each([
        '128.0.0.1',
        '93.184.216.34',
        '0127.0.0.1',
        '127.0.0.1.evil.test',
        '::ffff:127.0.0.1.evil',
    ])('should count %s, which only looks like loopback', async (ip) => {
        expect(await burst(createApp(), ip, 3)).toEqual([200, 200, 429]);
    });

    it.each([
        'constructor',
        '__proto__',
        'toString',
        'not-an-ip',
    ])('should count a forwarded %s like any other key', async (forwarded) => {
        const app = createApp({ options: { trustProxy: true } });
        const statuses : number[] = [];

        for (let i = 0; i < 3; i++) {
            const response = await app.fetch(createRequest('203.0.113.7', { 'x-forwarded-for': forwarded }));

            statuses.push(response.status);
        }

        expect(statuses).toEqual([200, 200, 429]);
    });

    it('should give each client behind a port-appending proxy its own bucket', async () => {
        const app = createApp({ options: { trustProxy: true } });
        const statuses : number[] = [];

        for (const forwarded of ['198.51.100.1:5001', '198.51.100.2:6002', '[2001:db8::3]:443']) {
            const response = await app.fetch(createRequest('10.0.0.5', { 'x-forwarded-for': forwarded }));

            statuses.push(response.status);
        }

        expect(statuses).toEqual([200, 200, 200]);
    });

    it.each([
        ['198.51.100.1:5001', '198.51.100.1:5002', '198.51.100.1:5003'],
        ['[2001:db8::3]:443', '[2001:db8::3]:444', '2001:db8::3'],
    ])('should share one bucket for one host on rotating ports', async (...forwarded) => {
        const app = createApp({ options: { trustProxy: true } });
        const statuses : number[] = [];

        for (const value of forwarded) {
            const response = await app.fetch(createRequest('10.0.0.5', { 'x-forwarded-for': value }));

            statuses.push(response.status);
        }

        expect(statuses).toEqual([200, 200, 429]);
    });

    it('should give each user behind one address a budget of its own', async () => {
        const app = createApp();
        const statuses : number[] = [];

        for (const user of ['alice', 'alice', 'bob', 'bob', 'carol']) {
            const response = await app.fetch(createRequest('198.51.100.9', { 'x-user': user }));

            statuses.push(response.status);
        }

        expect(statuses).toEqual([200, 200, 200, 200, 200]);
        expect((await app.fetch(createRequest('198.51.100.9', { 'x-user': 'alice' }))).status).toEqual(429);
    });

    // The first stage alone, in front of a stand-in authorization step that
    // throws 401 for an `x-fail` request, answered by an error handler the
    // way the real error middleware answers it.
    // The handler stands in for the authorization middleware and the
    // routes: `x-fail` names the error it raises, answered by the real error
    // middleware, which is what records the code the limiter reads.
    function createFirstStageApp() {
        const app = new App();

        registerRateLimitMiddleware(app);
        app.get('/authorize/info', defineCoreHandler(async (event) => {
            const fail = event.request.headers.get('x-fail');

            if (fail) {
                await new Promise((resolve) => {
                    setTimeout(resolve, 1);
                });
            }

            switch (fail) {
                case 'invalid': throw JWTError.invalid();
                case 'expired': throw JWTError.expired();
                case 'inactive': throw JWTError.notActive();
                case 'key-inactive': throw JWTError.keyNotActive();
                case 'client': throw OAuth2ClientError.invalid();
                case 'unauthorized': throw new UnauthorizedError();
                case 'body-token': {
                    setRequestBodyToken(event);

                    throw JWTError.invalid();
                }
                default: return 'ok';
            }
        }));
        registerErrorMiddleware(app);

        return app;
    }

    const FORGED = { authorization: 'Bearer forged', 'x-fail': 'invalid' };

    it('should never count a valid request before authentication', async () => {
        const app = createFirstStageApp();
        const statuses = await burst(app, '203.0.113.9', RATE_LIMIT_FAILED_AUTHENTICATION_MAX + 50);

        expect(statuses.every((status) => status === 200)).toBeTruthy();
    });

    it('should refuse an address once its failed authentications reach the limit', async () => {
        const app = createFirstStageApp();

        for (let i = 0; i < RATE_LIMIT_FAILED_AUTHENTICATION_MAX; i++) {
            const response = await app.fetch(createRequest('203.0.113.10', FORGED));

            expect(response.status).toEqual(401);
        }

        expect((await app.fetch(createRequest('203.0.113.10', FORGED))).status).toEqual(429);
        // the address is refused as a whole, valid requests included
        expect((await app.fetch(createRequest('203.0.113.10'))).status).toEqual(429);
        expect((await app.fetch(createRequest('203.0.113.11'))).status).toEqual(200);
    });

    it('should bound a parallel burst of failed authentications by the limit', async () => {
        const app = createFirstStageApp();
        const total = RATE_LIMIT_FAILED_AUTHENTICATION_MAX + 20;

        const responses = await Promise.all(
            Array.from({ length: total }, () => app.fetch(createRequest('203.0.113.12', FORGED))),
        );

        expect(responses.filter((r) => r.status === 401)).toHaveLength(RATE_LIMIT_FAILED_AUTHENTICATION_MAX);
        expect(responses.filter((r) => r.status === 429)).toHaveLength(20);
    });

    it.each([
        ['a wrong Basic credential', { authorization: 'Basic d3Jvbmc6d3Jvbmc=', 'x-fail': 'unauthorized' }],
        ['a wrong client secret in the body', { 'x-fail': 'client' }],
        ['a forged token in the body', { 'x-fail': 'body-token' }],
    ])('should count %s', async (_label, headers) => {
        const app = createFirstStageApp();

        for (let i = 0; i < RATE_LIMIT_FAILED_AUTHENTICATION_MAX; i++) {
            await app.fetch(createRequest('203.0.113.13', headers));
        }

        expect((await app.fetch(createRequest('203.0.113.13', headers))).status).toEqual(429);
    });

    it.each([
        ['an expired token', { authorization: 'Bearer expired', 'x-fail': 'expired' }],
        ['a revoked token', { authorization: 'Bearer revoked', 'x-fail': 'inactive' }],
        ['a token of a disabled or deleted signing key', { authorization: 'Bearer issued', 'x-fail': 'key-inactive' }],
        ['a request carrying no credential', { 'x-fail': 'unauthorized' }],
    ])('should never count %s', async (_label, headers) => {
        const app = createFirstStageApp();
        const statuses : number[] = [];

        for (let i = 0; i < RATE_LIMIT_FAILED_AUTHENTICATION_MAX + 50; i++) {
            statuses.push((await app.fetch(createRequest('203.0.113.14', headers))).status);
        }

        expect(statuses.every((status) => status === 401)).toBeTruthy();
    });
});

describe('registerRateLimitMiddleware across a window reset', () => {
    const FORGED_TOKEN = { authorization: 'Bearer forged', 'x-fail': '1' };

    afterEach(() => {
        vi.useRealTimers();
    });

    // The first stage with a route that holds a successful response open
    // until `release` is called, so it completes in a later window than the
    // one that counted it.
    function createHoldingApp() {
        const { promise: held, resolve: reached } = Promise.withResolvers<void>();
        const { promise: released, resolve: release } = Promise.withResolvers<void>();

        const app = new App();

        registerRateLimitMiddleware(app);
        app.get('/authorize/info', defineCoreHandler(async (event) => {
            if (event.request.headers.get('x-hold')) {
                reached();
                await released;

                return 'ok';
            }

            if (event.request.headers.get('x-fail')) {
                throw JWTError.invalid();
            }

            return 'ok';
        }));
        registerErrorMiddleware(app);

        return {
            app,
            held,
            release,
        };
    }

    it('should not refund a successful response of an ended window into the new one', async () => {
        // Only the window timer and the clock are faked: the store resets its
        // window on `setInterval`, and the reset header reads `Date`.
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });

        const ip = '203.0.113.20';
        const {
            app,
            held,
            release,
        } = createHoldingApp();

        const pending = app.fetch(createRequest(ip, { 'x-hold': '1' }));

        await held;

        vi.advanceTimersByTime(60 * 1000);

        for (let i = 0; i < RATE_LIMIT_FAILED_AUTHENTICATION_MAX; i++) {
            const response = await app.fetch(createRequest(ip, FORGED_TOKEN));

            expect(response.status).toEqual(401);
        }

        release();

        const response = await pending;

        expect(response.status).toEqual(200);
        // the quota the new window has left, not what the ended one had
        expect(response.headers.get('ratelimit-remaining')).toEqual('0');

        // the new window's failures still count in full
        expect((await app.fetch(createRequest(ip, FORGED_TOKEN))).status).toEqual(429);
    });
});

describe('registerIdentityRateLimitMiddleware', () => {
    function createBudgetApp(budgets: typeof BUDGETS) {
        const app = new App();

        registerIdentityStandIn(app);
        registerIdentityRateLimitMiddleware(app, budgets);
        app.get('/authorize/info', defineCoreHandler(() => 'ok'));

        return app;
    }

    async function count(app: App, headers: Record<string, string>, total: number) {
        let passed = 0;

        for (let i = 0; i < total; i++) {
            if ((await app.fetch(createRequest('198.51.100.9', headers))).status === 200) {
                passed++;
            }
        }

        return passed;
    }

    it('should give anonymous requests, users and clients their own budget', async () => {
        const app = createBudgetApp({
            anonymous: 2,
            user: 3,
            client: 4,
        });

        expect(await count(app, {}, 6)).toEqual(2);
        expect(await count(app, { 'x-user': 'alice' }, 6)).toEqual(3);
        expect(await count(app, { 'x-client': 'robot' }, 6)).toEqual(4);
    });

    it('should raise the anonymous budget alone', async () => {
        const app = createBudgetApp({
            anonymous: 5,
            user: 1,
            client: 1,
        });

        // the users behind one address keep a budget of their own
        expect(await count(app, {}, 6)).toEqual(5);
        expect(await count(app, { 'x-user': 'alice' }, 3)).toEqual(1);
    });
});
