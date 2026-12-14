/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { RemotePolicy } from '@authup/access';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { createRemotePolicyAuthorization } from '../../../../src/app/modules/policy/authorization.ts';

describe('app/modules/policy (remote policy authorization)', () => {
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

    function policy(options: Partial<RemotePolicy> = {}) : RemotePolicy {
        return {
            type: 'remote',
            url: 'http://127.0.0.1:1/access/v1/evaluation',
            ...options,
        };
    }

    it('should send no header without auth and a fixed bearer token as is', async () => {
        const authorization = createRemotePolicyAuthorization();

        expect(await authorization.get(policy())).toBeUndefined();
        expect(await authorization.get(policy({ token: 'abc' }))).toEqual('Bearer abc');
    });

    it('should reveal a stored secret before it is sent', async () => {
        const revealed : string[] = [];
        const authorization = createRemotePolicyAuthorization({
            reveal: (value) => {
                revealed.push(value);

                return value.replace('enc:', '');
            },
        });

        expect(await authorization.get(policy({ token: 'enc:abc' }))).toEqual('Bearer abc');

        await authorization.get(policy({
            tokenUrl,
            clientId: 'authup',
            clientSecret: 'enc:secret',
        }));

        expect(revealed).toEqual(['enc:abc', 'enc:secret']);
        expect(grants[0].authorization).toEqual(`Basic ${new TextEncoder().encode('authup:secret').toBase64()}`);
    });

    it('should mint a client credentials token once and reuse it until shortly before it expires', async () => {
        let now = 0;
        const authorization = createRemotePolicyAuthorization({ now: () => now });
        const value = policy({
            tokenUrl,
            clientId: 'authup',
            clientSecret: 'secret',
            scope: 'authzen',
        });

        const [first, second] = await Promise.all([authorization.get(value), authorization.get({ ...value })]);

        expect(first).toEqual(second);
        expect(first).toMatch(/^Bearer token-\d+$/);
        expect(grants).toHaveLength(1);
        expect(grants[0].authorization).toEqual(`Basic ${new TextEncoder().encode('authup:secret').toBase64()}`);
        expect(grants[0].body).toMatchObject({ grant_type: 'client_credentials', scope: 'authzen' });
        expect(grants[0].body.client_secret).toBeUndefined();

        now = 80_000;
        expect(await authorization.get(value)).toEqual(first);
        expect(grants).toHaveLength(1);

        now = 95_000;
        expect(await authorization.get(value)).not.toEqual(first);
        expect(grants).toHaveLength(2);
    });

    it('should mint a new token after the endpoint rejected the current one', async () => {
        expiresIn = undefined;

        const authorization = createRemotePolicyAuthorization();
        const value = policy({
            tokenUrl,
            clientId: 'authup',
            clientSecret: 'secret',
        });

        const first = await authorization.get(value);

        expect(await authorization.get(value)).toEqual(first);

        authorization.invalidate?.(value);

        expect(await authorization.get(value)).not.toEqual(first);
        expect(grants).toHaveLength(2);
    });

    it('should reject when the token endpoint refuses, and try again on the next request', async () => {
        status = 401;

        const authorization = createRemotePolicyAuthorization();
        const value = policy({
            tokenUrl,
            clientId: 'authup',
            clientSecret: 'wrong',
        });

        await expect(authorization.get(value)).rejects.toThrow();

        status = 200;
        await expect(authorization.get(value)).resolves.toMatch(/^Bearer /);
        expect(grants).toHaveLength(2);
    });
});
