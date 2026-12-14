/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { EnvironmentName } from '@authup/kit';
import { GoneError } from '@ebec/http';
import { createNoopLogger } from '@authup/server-kit';
import type { Logger } from '@authup/server-kit';
import type { App as AppType } from 'routup';
import { App, defineCoreHandler, defineErrorHandler } from 'routup';
import { describe, expect, it } from 'vitest';
import {
    createLoggerMiddleware,
    redactSensitiveURLParams,
} from '../../../../src/adapters/http/middleware/built-in/logger.ts';

function createProductionApp() : { app: AppType, lines: string[] } {
    const lines : string[] = [];
    const logger = createNoopLogger();

    logger.http = ((line: unknown) => {
        lines.push(String(line));

        return logger;
    }) as Logger['http'];

    const app = new App();

    app.use(createLoggerMiddleware({ env: EnvironmentName.PRODUCTION, logger }));

    return { app, lines };
}

describe('createLoggerMiddleware in production', () => {
    it('should log an error no handler answered with the status of the error', async () => {
        const { app, lines } = createProductionApp();

        app.get('/gone', defineCoreHandler(() => {
            throw new GoneError();
        }));

        await app.fetch(new Request('http://server.test/gone'));

        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain('/gone 410');
    });

    it('should log an error without a status that no handler answered as 500', async () => {
        const { app, lines } = createProductionApp();

        app.get('/broken', defineCoreHandler(() => {
            throw new Error('broken');
        }));

        await app.fetch(new Request('http://server.test/broken'));

        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain('/broken 500');
    });

    it('should log an answered error with the status of the response', async () => {
        const { app, lines } = createProductionApp();

        app.get('/refused', defineCoreHandler(() => {
            throw new Error('refused');
        }));
        app.use(defineErrorHandler(() => new Response(null, { status: 403 })));

        await app.fetch(new Request('http://server.test/refused'));

        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain('/refused 403');
    });

    it('should skip a request that succeeded', async () => {
        const { app, lines } = createProductionApp();

        app.get('/fine', defineCoreHandler(() => 'ok'));

        await app.fetch(new Request('http://server.test/fine'));

        expect(lines).toHaveLength(0);
    });
});

describe('redactSensitiveURLParams', () => {
    it('should redact an id_token_hint from a /logout URL', () => {
        const redacted = redactSensitiveURLParams('/logout?id_token_hint=eyJhbGciOi.eyJzdWIi.sig&state=abc');

        expect(redacted).not.toContain('eyJhbGciOi');
        expect(redacted).toContain('id_token_hint=***');
        expect(redacted).toContain('state=abc');
    });

    it('should redact an authorization code from a callback URL', () => {
        const redacted = redactSensitiveURLParams('/identity-providers/x/authorize-callback?code=secret-code&state=s');

        expect(redacted).toContain('code=***');
        expect(redacted).toContain('state=s');
    });

    it('should redact a device code and a user code', () => {
        const redacted = redactSensitiveURLParams('/token?grant_type=device_code&device_code=abc123&user_code=BCDF-GHJK');

        expect(redacted).toContain('device_code=***');
        expect(redacted).toContain('user_code=***');
        expect(redacted).not.toContain('abc123');
        expect(redacted).not.toContain('BCDF-GHJK');
    });

    it('should redact the token exchange tokens of a refused request', () => {
        const redacted = redactSensitiveURLParams('/token?subject_token=eyJzdWIi.sig&actor_token=eyJhY3Qi.sig&audience=storage');

        expect(redacted).toContain('subject_token=***');
        expect(redacted).toContain('actor_token=***');
        expect(redacted).toContain('audience=storage');
        expect(redacted).not.toContain('eyJzdWIi');
        expect(redacted).not.toContain('eyJhY3Qi');
    });

    it('should redact a login hint and an account link handle', () => {
        const redacted = redactSensitiveURLParams('/authorize?login_hint=a%40b.c&linkHandle=x1y2');

        expect(redacted).toContain('login_hint=***');
        expect(redacted).toContain('linkHandle=***');
        expect(redacted).not.toContain('a%40b.c');
        expect(redacted).not.toContain('x1y2');
    });

    it('should redact the parameters that carry an encoded authorize request', () => {
        const codeRequest = Buffer.from(JSON.stringify({ login_hint: 'a@b.c' })).toBase64();
        const redacted = redactSensitiveURLParams(`/identity-providers/x/authorize-out?codeRequest=${codeRequest}` +
            '&redirect=%2Fauthorize%3Flogin_hint%3Da%2540b.c');

        expect(redacted).toContain('codeRequest=***');
        expect(redacted).toContain('redirect=***');
        expect(redacted).not.toContain(codeRequest);
        expect(redacted).not.toContain('a%2540b.c');
    });

    it('should redact every occurrence of a repeated sensitive param', () => {
        const redacted = redactSensitiveURLParams('/logout?id_token_hint=a&id_token_hint=b');

        expect(redacted).not.toContain('=a');
        expect(redacted).not.toContain('=b');
    });

    it('should leave a query-less URL untouched', () => {
        expect(redactSensitiveURLParams('/logout')).toEqual('/logout');
    });

    it('should leave non-sensitive params untouched', () => {
        const url = '/users?filter%5Bname%5D=foo&page%5Blimit%5D=10';

        expect(redactSensitiveURLParams(url)).toEqual(url);
    });
});
