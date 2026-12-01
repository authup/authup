/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import {
    buildAuthorizeURL,
    createPKCE,
    decodeJWT,
    deleteAttempt,
    filterLiteralRedirectURIs,
    findCoveringPattern,
    joinRedirectURIs,
    readAttempt,
    saveAttempt,
    splitRedirectURIs,
    withRedirectURI,
    withoutRedirectURI,
} from '../../src/components/record/client-test/index.ts';

function toBase64URL(bytes: Uint8Array) : string {
    let binary = '';

    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeSegment(value: Record<string, unknown>) : string {
    return toBase64URL(new TextEncoder().encode(JSON.stringify(value)));
}

const CALLBACK = 'https://auth.example.com/console/admin/clients/test/callback';

describe('client sign-in test helpers', () => {
    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('derives the S256 challenge from the verifier', async () => {
        const { verifier, challenge } = await createPKCE();

        expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/);

        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));

        expect(challenge).toEqual(toBase64URL(new Uint8Array(digest)));
    });

    it('builds the authorize url with only the options that are set', () => {
        const url = new URL(buildAuthorizeURL({
            apiUrl: 'https://auth.example.com/',
            clientId: 'c1',
            redirectUri: CALLBACK,
            scopes: ['openid', 'email'],
            state: 's1',
            nonce: 'n1',
            challenge: 'ch1',
            prompt: 'login',
            maxAge: 0,
        }));

        expect(url.pathname).toEqual('/authorize');
        expect(Object.fromEntries(url.searchParams)).toEqual({
            client_id: 'c1',
            response_type: 'code',
            redirect_uri: CALLBACK,
            scope: 'openid email',
            state: 's1',
            nonce: 'n1',
            code_challenge: 'ch1',
            code_challenge_method: 'S256',
            prompt: 'login',
            max_age: '0',
        });
    });

    it('builds a plain link without state, nonce or PKCE', () => {
        const url = new URL(buildAuthorizeURL({
            apiUrl: 'https://auth.example.com/',
            clientId: 'c1',
            redirectUri: 'https://app.example.com/cb',
            scopes: [],
        }));

        expect(Object.fromEntries(url.searchParams)).toEqual({
            client_id: 'c1',
            response_type: 'code',
            redirect_uri: 'https://app.example.com/cb',
        });
    });

    it('keeps only literal redirect URIs', () => {
        expect(filterLiteralRedirectURIs(['https://a.example.com/**', 'https://b.example.com/cb'])).toEqual(['https://b.example.com/cb']);
    });

    it('adds and removes only the callback, keeping the other entries in order', () => {
        const list = splitRedirectURIs('https://a.example.com/cb,https://b.example.com/cb');

        const enabled = withRedirectURI(list, CALLBACK);

        expect(enabled).toEqual(['https://a.example.com/cb', 'https://b.example.com/cb', CALLBACK]);
        expect(withRedirectURI(enabled, CALLBACK)).toEqual(enabled);

        expect(withoutRedirectURI(enabled, CALLBACK)).toEqual(list);
        expect(joinRedirectURIs(withoutRedirectURI([CALLBACK], CALLBACK))).toBeNull();
        expect(splitRedirectURIs(null)).toEqual([]);
        expect(splitRedirectURIs('')).toEqual([]);
    });

    it('finds a pattern that already accepts the callback', () => {
        expect(findCoveringPattern(['https://auth.example.com/**'], CALLBACK)).toEqual('https://auth.example.com/**');
        expect(findCoveringPattern(['https://other.example.com/**', CALLBACK], CALLBACK)).toBeUndefined();
    });

    it('decodes a token and refuses a malformed one', () => {
        const token = `${encodeSegment({ alg: 'RS256' })}.${encodeSegment({ sub: 'u1', exp: 1 })}.sig`;

        expect(decodeJWT(token)).toEqual({ header: { alg: 'RS256' }, payload: { sub: 'u1', exp: 1 } });
        expect(decodeJWT('nope')).toBeUndefined();
        expect(decodeJWT('a.b.c')).toBeUndefined();
    });

    it('stores an attempt by state and forgets it', () => {
        const attempt = {
            clientId: 'c1',
            state: 's1',
            nonce: 'n1',
            verifier: 'v1',
            redirectUri: CALLBACK,
            scopes: ['openid'],
            createdAt: Date.now(),
        };

        saveAttempt(attempt);
        expect(readAttempt('s1')).toEqual(attempt);
        expect(readAttempt('s2')).toBeUndefined();

        deleteAttempt('s1');
        expect(readAttempt('s1')).toBeUndefined();
    });

    it('hands an attempt to another tab of the console', () => {
        saveAttempt({
            clientId: 'c1',
            state: 's1',
            nonce: 'n1',
            verifier: 'v1',
            redirectUri: CALLBACK,
            scopes: [],
            createdAt: Date.now(),
        });

        // a tab opened with noopener starts with an empty session storage
        sessionStorage.clear();

        expect(readAttempt('s1')?.verifier).toEqual('v1');
    });

    it('forgets an attempt older than ten minutes', () => {
        const now = Date.now();
        saveAttempt({
            clientId: 'c1',
            state: 's1',
            nonce: 'n1',
            verifier: 'v1',
            redirectUri: CALLBACK,
            scopes: [],
            createdAt: now,
        });

        vi.spyOn(Date, 'now').mockReturnValue(now + (10 * 60 * 1000) + 1);

        expect(readAttempt('s1')).toBeUndefined();
        expect(localStorage.length).toEqual(0);
    });
});
