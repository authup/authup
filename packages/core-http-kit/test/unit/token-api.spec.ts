/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { MemoryTransport } from 'hapic';
import type { TransportRequest } from 'hapic';
import { OAuth2TokenGrant } from '@authup/specs';
import {
    describe,
    expect,
    expectTypeOf,
    it,
} from 'vitest';
import { Client } from '../../src/index.ts';
import type { OAuth2TokenGrantParameters } from '../../src/index.ts';

const TOKEN_RESPONSE = {
    access_token: 'access',
    expires_in: 900,
    token_type: 'Bearer',
};

function readForm(request: TransportRequest) : Record<string, string> {
    if (!(request.body instanceof URLSearchParams)) {
        throw new Error('The request body is not urlencoded.');
    }

    return Object.fromEntries(request.body);
}

describe('src/domains/workflows/oauth2/token', () => {
    it('should send the otp of a password grant as a form field', async () => {
        const transport = new MemoryTransport({ fetch: () => ({ body: TOKEN_RESPONSE }) });
        const client = new Client({
            baseURL: 'http://fake.test/',
            transport,
        });

        const response = await client.token.createWithPassword({
            username: 'admin',
            password: 'start123',
            otp: '123456',
        });

        expect(response.access_token).toEqual('access');
        expect(transport.requests).toHaveLength(1);

        const [request] = transport.requests;

        expect(request.url).toEqual('http://fake.test/token');
        expect(readForm(request)).toEqual({
            grant_type: OAuth2TokenGrant.PASSWORD,
            username: 'admin',
            password: 'start123',
            otp: '123456',
        });
    });

    it('should send a token exchange with authup\'s cap and expires_in', async () => {
        const transport = new MemoryTransport({ fetch: () => ({ body: TOKEN_RESPONSE }) });
        const client = new Client({
            baseURL: 'http://fake.test/',
            transport,
        });

        await client.token.createWithTokenExchange({
            subject_token: 'subject',
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            audience: 'storage',
            cap: ['storage:read', 'storage:write'],
            expires_in: 300,
        });

        const [request] = transport.requests;

        expect(readForm(request)).toEqual({
            grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
            subject_token: 'subject',
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            audience: 'storage',
            cap: 'storage:read storage:write',
            expires_in: '300',
        });
    });

    it('should send a token exchange through create with authup\'s extensions', async () => {
        const transport = new MemoryTransport({ fetch: () => ({ body: TOKEN_RESPONSE }) });
        const client = new Client({
            baseURL: 'http://fake.test/',
            transport,
        });

        await client.token.create({
            grant_type: OAuth2TokenGrant.TOKEN_EXCHANGE,
            subject_token: 'subject',
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            audience: 'storage',
            cap: 'storage:read',
        });

        const [request] = transport.requests;

        expect(readForm(request)).toEqual({
            grant_type: OAuth2TokenGrant.TOKEN_EXCHANGE,
            subject_token: 'subject',
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            audience: 'storage',
            cap: 'storage:read',
        });
    });

    it('should type a token exchange by what the server requires', () => {
        expectTypeOf<OAuth2TokenGrantParameters>().extract<{ grant_type: `${OAuth2TokenGrant.TOKEN_EXCHANGE}` }>()
            .toHaveProperty('cap')
            .toEqualTypeOf<string | string[]>();
        // Upstream: tada5hi/hapic#1149 (toExtend until an extension can narrow audience to a clean string)
        expectTypeOf<OAuth2TokenGrantParameters>().extract<{ grant_type: `${OAuth2TokenGrant.TOKEN_EXCHANGE}` }>()
            .toHaveProperty('audience')
            .toExtend<string>();

        const subject = {
            subject_token: 'subject',
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
        };

        // @ts-expect-error cap is required
        const withoutCap : OAuth2TokenGrantParameters = {
            grant_type: OAuth2TokenGrant.TOKEN_EXCHANGE,
            ...subject,
            audience: 'storage',
        };

        // @ts-expect-error audience is required
        const withoutAudience : OAuth2TokenGrantParameters = {
            grant_type: OAuth2TokenGrant.TOKEN_EXCHANGE,
            ...subject,
            cap: 'storage:read',
        };

        const withAudiences : OAuth2TokenGrantParameters = {
            grant_type: OAuth2TokenGrant.TOKEN_EXCHANGE,
            ...subject,
            // @ts-expect-error the server takes one audience
            audience: ['storage', 'billing'],
            cap: 'storage:read',
        };

        // @ts-expect-error an actor_token needs its actor_token_type
        const withoutActorType : OAuth2TokenGrantParameters = {
            grant_type: OAuth2TokenGrant.TOKEN_EXCHANGE,
            ...subject,
            audience: 'storage',
            cap: 'storage:read',
            actor_token: 'actor',
        };

        expect([withoutCap, withoutAudience, withAudiences, withoutActorType]).toHaveLength(4);
    });
});
