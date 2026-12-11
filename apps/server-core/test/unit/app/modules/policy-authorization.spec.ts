/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PolicyEndpointConfig } from '@authup/server-config';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { createPolicyEndpointAuthorization } from '../../../../src/app/modules/policy/authorization.ts';

describe('app/modules/policy (endpoint authorization)', () => {
    const grants : { authorization?: string, body: Record<string, string> }[] = [];
    let expiresIn : number | undefined = 120;
    let status = 200;
    let counter = 0;

    const server = createServer((req, res) => {
        let raw = '';

        req.on('data', (chunk) => {
            raw += chunk;
        });
        req.on('end', () => {
            grants.push({
                authorization: req.headers.authorization,
                body: Object.fromEntries(new URLSearchParams(raw)),
            });

            counter++;

            res.writeHead(status, { 'content-type': 'application/json' });
            res.end(JSON.stringify(status === 200 ?
                {
                    access_token: `token-${counter}`,
                    token_type: 'Bearer',
                    ...(typeof expiresIn === 'number' ? { expires_in: expiresIn } : {}),
                } :
                { error: 'invalid_client' }));
        });
    });

    let tokenUrl = '';

    beforeAll(async () => {
        await new Promise<void>((resolve) => {
            server.listen(0, '127.0.0.1', resolve);
        });
        tokenUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/token`;
    });

    afterAll(async () => {
        await new Promise<void>((resolve) => {
            server.close(() => resolve());
        });
    });

    beforeEach(() => {
        grants.length = 0;
        expiresIn = 120;
        status = 200;
    });

    function endpoint(auth: PolicyEndpointConfig['auth']) : Record<string, PolicyEndpointConfig> {
        return {
            pdp: {
                url: 'http://127.0.0.1:1/access/v1/evaluation',
                timeout: 2_000,
                cacheTtl: 0,
                auth,
            },
        };
    }

    it('should send no header without auth and a fixed bearer token as is', async () => {
        expect(await createPolicyEndpointAuthorization(endpoint(undefined)).get('pdp')).toBeUndefined();
        expect(await createPolicyEndpointAuthorization(endpoint({ type: 'bearer', token: 'abc' })).get('pdp')).toEqual('Bearer abc');
        expect(await createPolicyEndpointAuthorization(endpoint(undefined)).get('other')).toBeUndefined();
    });

    it('should mint a client credentials token once and reuse it until shortly before it expires', async () => {
        let now = 0;
        const authorization = createPolicyEndpointAuthorization(endpoint({
            type: 'oauth2',
            tokenUrl,
            grantType: 'client_credentials',
            clientId: 'authup',
            clientSecret: 'secret',
            scope: 'authzen',
        }), { now: () => now });

        const [first, second] = await Promise.all([authorization.get('pdp'), authorization.get('pdp')]);

        expect(first).toEqual(second);
        expect(first).toMatch(/^Bearer token-\d+$/);
        expect(grants).toHaveLength(1);
        expect(grants[0].authorization).toEqual(`Basic ${new TextEncoder().encode('authup:secret').toBase64()}`);
        expect(grants[0].body).toMatchObject({ grant_type: 'client_credentials', scope: 'authzen' });
        expect(grants[0].body.client_secret).toBeUndefined();

        now = 80_000;
        expect(await authorization.get('pdp')).toEqual(first);
        expect(grants).toHaveLength(1);

        now = 95_000;
        expect(await authorization.get('pdp')).not.toEqual(first);
        expect(grants).toHaveLength(2);
    });

    it('should mint a new token after the endpoint rejected the current one', async () => {
        expiresIn = undefined;

        const authorization = createPolicyEndpointAuthorization(endpoint({
            type: 'oauth2',
            tokenUrl,
            grantType: 'client_credentials',
            clientId: 'authup',
            clientSecret: 'secret',
        }));

        const first = await authorization.get('pdp');

        expect(await authorization.get('pdp')).toEqual(first);

        authorization.invalidate?.('pdp');

        expect(await authorization.get('pdp')).not.toEqual(first);
        expect(grants).toHaveLength(2);
    });

    it('should mint a token with the password grant', async () => {
        const authorization = createPolicyEndpointAuthorization(endpoint({
            type: 'oauth2',
            tokenUrl,
            grantType: 'password',
            clientId: 'authup',
            username: 'pdp-user',
            password: 'pdp-password',
        }));

        await authorization.get('pdp');

        expect(grants[0].authorization).toBeUndefined();
        expect(grants[0].body).toMatchObject({
            grant_type: 'password',
            username: 'pdp-user',
            password: 'pdp-password',
            client_id: 'authup',
        });
    });

    it('should reject when the token endpoint refuses, and try again on the next request', async () => {
        status = 401;

        const authorization = createPolicyEndpointAuthorization(endpoint({
            type: 'oauth2',
            tokenUrl,
            grantType: 'client_credentials',
            clientId: 'authup',
            clientSecret: 'wrong',
        }));

        await expect(authorization.get('pdp')).rejects.toThrow();

        status = 200;
        await expect(authorization.get('pdp')).resolves.toMatch(/^Bearer /);
        expect(grants).toHaveLength(2);
    });
});
