/*
 * Copyright (c) 2024-2026.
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
    vi,
} from 'vitest';
import type { Client, OAuth2AuthorizationCodeRequest, Realm } from '@authup/core-kit';
import { ScopeName } from '@authup/core-kit';
import { Client as HTTPClient } from '@authup/core-http-kit';
import {
    OAuth2AuthorizationCodeChallengeMethod,
    OAuth2AuthorizationResponseType,
    OAuth2ErrorCode,
} from '@authup/specs';
import { ErrorCode } from '@authup/errors';
import { isClientError } from 'hapic';
import { buildOAuth2CodeChallenge, generateOAuth2CodeVerifier } from '../../../../../../src/core/index.ts';
import {
    createFakeClient,
    createFakeRealm,
    createFakeUser,
    expectClientError,
    httpRequest,
} from '../../../../../utils/index.ts';
import { createTestApplication } from '../../../../../app/index.ts';
import { CacheInjectionKey } from '../../../../../../src/app/index.ts';

describe('grant-authorize', () => {
    let confidentialClient : Client;
    let confidentialSecret : string;

    let publicClient : Client;

    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();

        confidentialSecret = generateOAuth2CodeVerifier();
        confidentialClient = (await suite.client
            .client
            .create(createFakeClient({
                secret: confidentialSecret,
                secretHashed: false,
                secretEncrypted: false,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
            }))).data;

        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: confidentialClient.id,
        });

        publicClient = (await suite.client
            .client
            .create(createFakeClient({
                authMethod: 'none',
                tokenBindingMethod: 'none',
                secret: null,
            }))).data;

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: publicClient.id,
        });
    });

    afterAll(async () => {
        await suite.teardown();
    });

    // Authorize now requires the acting user's realm to match the client realm,
    // so a code for a non-master-realm client must be issued by a user in that
    // realm (not the master admin). Creates a realm user, logs in, and returns
    // an HTTP client bound to that user's bearer token.
    const loginAsRealmUser = async (realm: Realm): Promise<HTTPClient> => {
        const password = generateOAuth2CodeVerifier();
        const { data: user } = await suite.client.user.create(createFakeUser({
            realmId: realm.id,
            password,
        }));

        const login = await suite.client.token.createWithPassword({
            username: user.name,
            password,
            realm_id: realm.id,
        });

        const userClient = new HTTPClient({ baseURL: suite.baseURL });

        userClient.setAuthorizationHeader({ type: 'Bearer', token: login.access_token });

        return userClient;
    };

    it('should build oauth2 code challenge', async () => {
        const codeVerifier = 'Li5PBcECIXmMuuDsWHjexHnr6LNK6BWKKkcuJaAjeSkeux7p';
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        expect(codeChallenge).toEqual('lFtvTpirsB96UMQJgoRhKofsa0w7ShdPkJ3eJ6MgYVY');
    });

    it('should issue a 256-bit authorization code living at most ten minutes', async () => {
        const cache = suite.container.resolve(CacheInjectionKey);
        const set = vi.spyOn(cache, 'set');

        try {
            const response = await suite.client
                .authorize
                .confirm({
                    response_type: OAuth2AuthorizationResponseType.CODE,
                    client_id: confidentialClient.id,
                    redirect_uri: 'https://example.com/redirect',
                    scope: ScopeName.GLOBAL,
                    state: generateOAuth2CodeVerifier(),
                });

            const code = new URL(response.url).searchParams.get('code');

            expect(code).toMatch(/^[0-9a-f]{64}$/);

            const call = set.mock.calls.find(([key]) => String(key).includes(code!));

            expect(call).toBeDefined();
            expect(call![2]?.ttl).toBeLessThanOrEqual(600_000);
        } finally {
            set.mockRestore();
        }
    });

    it('should work with authorize grant for confidential client', async () => {
        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL} ${ScopeName.OPEN_ID}`,
                state,
            });

        expect(response.url).toBeDefined();

        const url = new URL(response.url);

        expect(url.searchParams.get('access_token')).toBeFalsy();
        expect(url.searchParams.get('code')).toBeDefined();
        expect(url.searchParams.get('id_token')).toEqual(null);

        const code = url.searchParams.get('code')!;

        const tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: confidentialClient.id,
                client_secret: confidentialSecret,
                redirect_uri: 'https://example.com/redirect',
                code,
            });

        expect(tokenResponse).toBeDefined();
        expect(tokenResponse.access_token).toBeDefined();
        expect(tokenResponse.id_token).toBeDefined();
        expect(tokenResponse.expires_in).toBeDefined();
        expect(tokenResponse.refresh_token).toBeDefined();
    });

    // An RP may carry state of its own in the redirect_uri query (the console
    // puts the post-login destination there). That has to survive three
    // separate places: the registered-pattern match, the `code`/`state`
    // append, and the byte-exact replay at /token (RFC 6749 4.1.3).
    it('should preserve a query string on the redirect uri', async () => {
        const state = generateOAuth2CodeVerifier();
        const redirectUri = 'https://example.com/redirect?redirect=%2Fusers';

        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: redirectUri,
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);

        // Appended, not overwritten: the RP's own parameter is still there
        // alongside the ones the authorization response adds.
        expect(url.searchParams.get('redirect')).toEqual('/users');
        expect(url.searchParams.get('state')).toEqual(state);

        const code = url.searchParams.get('code');

        expect(code).toBeTruthy();

        const tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: confidentialClient.id,
                client_secret: confidentialSecret,
                redirect_uri: redirectUri,
                code: code!,
            });

        expect(tokenResponse.access_token).toBeDefined();
    });

    // The positive case above only shows the original value is accepted; a
    // verifier that normalized the query would pass it too. RFC 6749 4.1.3
    // asks for the exact value back, and the console relies on that by
    // replaying the string it stored rather than rebuilding it from the
    // browser URL, so prove the strictness rather than assume it.
    it('should bind the code to the redirect uri byte for byte', async () => {
        const state = generateOAuth2CodeVerifier();

        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect?redirect=%2Fusers',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const code = new URL(response.url).searchParams.get('code') as string;

        // The same URL by every normalizing measure: `/` needs no escaping
        // inside a query value. Different bytes, so it must be refused.
        await expectClientError(
            () => suite.client
                .token
                .createWithAuthorizationCode({
                    client_id: confidentialClient.id,
                    client_secret: confidentialSecret,
                    redirect_uri: 'https://example.com/redirect?redirect=/users',
                    code,
                }),
            { status: 400, data: { error: OAuth2ErrorCode.INVALID_GRANT } },
        );
    });

    it('should work with authorize grant and PKCE for confidential client', async () => {
        const state = generateOAuth2CodeVerifier();
        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        const payload : OAuth2AuthorizationCodeRequest = {
            response_type: OAuth2AuthorizationResponseType.CODE,
            client_id: confidentialClient.id,
            redirect_uri: 'https://example.com/redirect',
            scope: `${ScopeName.GLOBAL}`,
            code_challenge: codeChallenge,
            code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
            state,
        };
        const response = await suite.client
            .authorize
            .confirm(payload);

        expect(response.url).toBeDefined();

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        const tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: confidentialClient.id,
                client_secret: confidentialSecret,
                redirect_uri: 'https://example.com/redirect',
                code,
                code_verifier: codeVerifier,
            });

        expect(tokenResponse).toBeDefined();
        expect(tokenResponse.access_token).toBeDefined();
    });

    describe('code redeemed twice', () => {
        async function issueCode() {
            const response = await suite.client.authorize.confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state: generateOAuth2CodeVerifier(),
            });

            return new URL(response.url).searchParams.get('code')!;
        }

        const redeem = (code: string, client = { client_id: confidentialClient.id, client_secret: confidentialSecret }) => suite
            .client.token.createWithAuthorizationCode({
                ...client,
                redirect_uri: 'https://example.com/redirect',
                code,
            });

        const isActive = async (token: string) => (await suite.client.token.introspect(
            { token },
            { authorizationHeaderInherit: true },
        )).active;

        it('should revoke the tokens of the code, the rotated ones included, and nothing else', async () => {
            const code = await issueCode();
            const first = await redeem(code);
            const rotated = await suite.client.token.createWithRefreshToken({
                client_id: confidentialClient.id,
                client_secret: confidentialSecret,
                refresh_token: first.refresh_token!,
            });
            const other = await redeem(await issueCode());

            await expectClientError(() => redeem(code), { status: 400, code: ErrorCode.OAUTH_GRANT_INVALID });

            expect(await isActive(first.access_token)).toBe(false);
            expect(await isActive(rotated.access_token)).toBe(false);
            expect(await isActive(rotated.refresh_token!)).toBe(false);
            expect(await isActive(other.access_token)).toBe(true);
        });

        it('should revoke nothing when another client presents the code', async () => {
            const secret = generateOAuth2CodeVerifier();
            const { data: client } = await suite.client.client.create(createFakeClient({
                secret,
                secretHashed: false,
                secretEncrypted: false,
                authMethod: 'secret',
            }));
            const code = await issueCode();
            const tokens = await redeem(code);

            await expectClientError(() => redeem(code, { client_id: client.id, client_secret: secret }), { status: 400 });

            expect(await isActive(tokens.access_token)).toBe(true);
        });
    });

    it.each([
        [{
            grant_type: 'password',
            username: 'admin',
            password: 'start123',
        }, 200],
        [{
            grant_type: 'password',
            username: 'admin',
            password: 'wrong',
        }, 400],
    ])('should forbid caching the token response (%o)', async (form, status) => {
        const response = await httpRequest(suite, 'POST', '/token', { form });

        expect(response.status).toEqual(status);
        expect(response.headers.get('cache-control')).toEqual('no-store');
        expect(response.headers.get('pragma')).toEqual('no-cache');
    });

    it('should not work with authorize grant and invalid PKCE', async () => {
        const state = generateOAuth2CodeVerifier();
        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        const payload : OAuth2AuthorizationCodeRequest = {
            state,
            response_type: OAuth2AuthorizationResponseType.CODE,
            client_id: confidentialClient.id,
            redirect_uri: 'https://example.com/redirect',
            scope: `${ScopeName.GLOBAL}`,
            code_challenge: codeChallenge,
            code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
        };

        const response = await suite.client
            .authorize
            .confirm(payload);

        expect(response.url).toBeDefined();

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        await expectClientError(
            () => suite.client.token.createWithAuthorizationCode({
                client_id: confidentialClient.id,
                client_secret: confidentialSecret,
                redirect_uri: 'https://example.com/redirect',
                code,
                code_verifier: generateOAuth2CodeVerifier(),
            }),
            { status: 400, code: ErrorCode.OAUTH_GRANT_INVALID },
        );
    });

    it('should reject token exchange when confidential client omits client_secret', async () => {
        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        await expectClientError(
            () => suite.client.token.createWithAuthorizationCode({
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                code,
            }),
            {
                status: 401,
                code: ErrorCode.OAUTH_CLIENT_INVALID,
                data: { error: OAuth2ErrorCode.INVALID_CLIENT },
            },
        );
    });

    it('should reject token exchange when confidential client provides wrong client_secret', async () => {
        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        await expectClientError(
            () => suite.client.token.createWithAuthorizationCode({
                client_id: confidentialClient.id,
                client_secret: 'wrong-secret',
                redirect_uri: 'https://example.com/redirect',
                code,
            }),
            { status: 401, code: ErrorCode.OAUTH_CLIENT_INVALID },
        );
    });

    it('should reject token exchange when authenticated client_id does not match the code', async () => {
        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        const otherSecret = generateOAuth2CodeVerifier();
        const { data: otherClient } = await suite.client
            .client
            .create(createFakeClient({
                secret: otherSecret,
                secretHashed: false,
                secretEncrypted: false,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
            }));

        await expectClientError(
            () => suite.client.token.createWithAuthorizationCode({
                client_id: otherClient.id,
                client_secret: otherSecret,
                redirect_uri: 'https://example.com/redirect',
                code,
            }),
            { status: 400, code: ErrorCode.OAUTH_GRANT_INVALID },
        );
    });

    it('should reject /authorize for public client without code_challenge', async () => {
        const state = generateOAuth2CodeVerifier();

        await expectClientError(
            () => suite.client.authorize.confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: publicClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            }),
            { data: { error: OAuth2ErrorCode.INVALID_REQUEST } },
        );
    });

    it('should reject token exchange when client_secret is provided without client_id', async () => {
        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        const tokenResponse = await httpRequest(suite, 'POST', '/token', {
            form: {
                grant_type: 'authorization_code',
                code,
                redirect_uri: 'https://example.com/redirect',
                client_secret: confidentialSecret,
            },
        });

        expect(tokenResponse.status).toEqual(400);

        const body = await tokenResponse.json() as { error?: string };

        expect(body.error).toEqual(OAuth2ErrorCode.INVALID_REQUEST);
    });

    it('should accept Basic auth credentials with URL-encoded special characters', async () => {
        const specialSecret = 'secret with spaces & + : %';
        const { data: specialClient } = await suite.client
            .client
            .create(createFakeClient({
                secret: specialSecret,
                secretHashed: false,
                secretEncrypted: false,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
            }));

        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: specialClient.id,
        });

        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: specialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        // RFC 6749 §2.3.1 + Appendix B: form-urlencode credentials before
        // base64. encodeURIComponent matches the percent-encoding part;
        // hapic doesn't apply form-encoding from the client side, but a
        // spec-compliant client would send it this way.
        const encodedId = encodeURIComponent(specialClient.id);
        const encodedSecret = encodeURIComponent(specialSecret);
        const basic = Buffer.from(`${encodedId}:${encodedSecret}`).toBase64();

        const tokenResponse = await httpRequest(suite, 'POST', '/token', {
            headers: { Authorization: `Basic ${basic}` },
            form: {
                grant_type: 'authorization_code',
                code,
                redirect_uri: 'https://example.com/redirect',
            },
        });

        expect(tokenResponse.status).toEqual(200);

        const body = await tokenResponse.json() as { access_token?: string };

        expect(body.access_token).toBeDefined();
    });

    it('should reject token exchange when client credentials are sent via both Basic header and body', async () => {
        const state = generateOAuth2CodeVerifier();
        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: confidentialClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        // hapic's TokenAPI deletes the Authorization header by default; bypass
        // the typed client and send raw to exercise the dual-method path.
        const basic = Buffer
            .from(`${confidentialClient.id}:${confidentialSecret}`)
            .toBase64();
        const tokenResponse = await httpRequest(suite, 'POST', '/token', {
            headers: { Authorization: `Basic ${basic}` },
            form: {
                grant_type: 'authorization_code',
                code,
                redirect_uri: 'https://example.com/redirect',
                client_id: confidentialClient.id,
                client_secret: confidentialSecret,
            },
        });

        expect(tokenResponse.status).toEqual(400);

        const body = await tokenResponse.json() as { error?: string };

        expect(body.error).toEqual(OAuth2ErrorCode.INVALID_REQUEST);
    });

    it('should work with authorize grant + PKCE for public client (no client_secret)', async () => {
        const state = generateOAuth2CodeVerifier();
        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: publicClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                code_challenge: codeChallenge,
                code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
                state,
            });

        const url = new URL(response.url);
        const code = url.searchParams.get('code')!;

        const tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: publicClient.id,
                redirect_uri: 'https://example.com/redirect',
                code,
                code_verifier: codeVerifier,
            });

        expect(tokenResponse.access_token).toBeDefined();
    });

    it('should scope a name-identified client on token exchange to the realm hint', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const secret = generateOAuth2CodeVerifier();
        const { data: client } = await suite.client
            .client
            .create(createFakeClient({
                realmId: realm.id,
                secret,
                secretHashed: false,
                secretEncrypted: false,
                authMethod: 'secret',
                tokenBindingMethod: 'none',
            }));
        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: client.id,
        });

        const userClient = await loginAsRealmUser(realm);
        const issueCode = async () => {
            const response = await userClient
                .authorize
                .confirm({
                    response_type: OAuth2AuthorizationResponseType.CODE,
                    client_id: client.id,
                    redirect_uri: 'https://example.com/redirect',
                    scope: `${ScopeName.GLOBAL}`,
                    state: generateOAuth2CodeVerifier(),
                });

            return new URL(response.url).searchParams.get('code')!;
        };

        // realm_id hint (UUID) scopes the client-name lookup
        let tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: client.name,
                client_secret: secret,
                redirect_uri: 'https://example.com/redirect',
                code: await issueCode(),
                realm_id: realm.id,
            });

        expect(tokenResponse.access_token).toBeDefined();

        // realm_id also accepts the realm name
        tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: client.name,
                client_secret: secret,
                redirect_uri: 'https://example.com/redirect',
                code: await issueCode(),
                realm_id: realm.name,
            });
        expect(tokenResponse.access_token).toBeDefined();

        // without a hint the name resolves in master, where the client does
        // not exist — deterministic fail-closed instead of an unscoped match
        const code = await issueCode();

        await expectClientError(
            () => suite.client.token.createWithAuthorizationCode({
                client_id: client.name,
                client_secret: secret,
                redirect_uri: 'https://example.com/redirect',
                code,
            }),
            {
                status: 401,
                code: ErrorCode.OAUTH_CLIENT_INVALID,
                data: { error: OAuth2ErrorCode.INVALID_CLIENT },
            },
        );
    });

    it('should include sid and a session-based auth_time in the id_token', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: client } = await suite.client
            .client
            .create(createFakeClient({
                realmId: realm.id,
                authMethod: 'none',
                tokenBindingMethod: 'none',
                secret: null,
            }));
        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: client.id,
        });

        // login creates a session — its id + creation time back the id_token claims
        const userClient = await loginAsRealmUser(realm);
        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        const response = await userClient
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: client.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL} ${ScopeName.OPEN_ID}`,
                code_challenge: codeChallenge,
                code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
                state: generateOAuth2CodeVerifier(),
            });

        const code = new URL(response.url).searchParams.get('code')!;
        const tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: client.name,
                redirect_uri: 'https://example.com/redirect',
                code,
                code_verifier: codeVerifier,
                realm_id: realm.id,
            });

        expect(tokenResponse.id_token).toBeDefined();

        const payload = JSON.parse(
            new TextDecoder().decode(Uint8Array.fromBase64(tokenResponse.id_token!.split('.')[1], { alphabet: 'base64url' })),
        ) as { sid?: unknown, auth_time?: unknown };

        expect(typeof payload.sid).toEqual('string');
        expect((payload.sid as string).length).toBeGreaterThan(0);
        expect(typeof payload.auth_time).toEqual('number');

        // plan 042 item 6: the id_token is minted at the exchange, so its `sid`
        // is the REAL backing session — the same one the access token carries.
        const introspection = await suite.client.token.introspect({ token: tokenResponse.access_token }, { authorizationHeaderInherit: true });

        expect(payload.sid).toEqual(introspection.session_id);
    });

    it('should reject /authorize when the identity realm differs from the client realm', async () => {
        // scenario 1: an identity logged in to realm A (here the master-realm
        // admin) authorizing against a client in realm B must be rejected with
        // login_required — otherwise a lingering session silently mints a
        // cross-realm code/token (confused deputy).
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: client } = await suite.client
            .client
            .create(createFakeClient({
                realmId: realm.id,
                authMethod: 'none',
                tokenBindingMethod: 'none',
                secret: null,
            }));
        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: client.id,
        });

        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        await expectClientError(
            () => suite.client.authorize.confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: client.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                code_challenge: codeChallenge,
                code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
                state: generateOAuth2CodeVerifier(),
            }),
            {
                status: 400,
                code: ErrorCode.OAUTH_LOGIN_REQUIRED,
                data: { error: OAuth2ErrorCode.LOGIN_REQUIRED },
            },
        );
    });

    it('should not leak identity data in the cross-realm login_required body', async () => {
        // The realm-mismatch rejection must NOT echo identity/realm details —
        // otherwise the 400 becomes a realm-enumeration oracle for an
        // (authenticated-adjacent) caller probing which realm a session belongs
        // to. Pins the "no identity data in the body" verifier condition.
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: client } = await suite.client
            .client
            .create(createFakeClient({
                realmId: realm.id,
                authMethod: 'none',
                tokenBindingMethod: 'none',
                secret: null,
            }));
        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: client.id,
        });

        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        expect.assertions(4);

        try {
            await suite.client.authorize.confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: client.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                code_challenge: codeChallenge,
                code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
                state: generateOAuth2CodeVerifier(),
            });
        } catch (e) {
            const data = (isClientError(e) ? e.response?.data : undefined) ?? {};

            expect(data.code).toEqual(ErrorCode.OAUTH_LOGIN_REQUIRED);
            // no identity / realm enumeration surface in the body
            expect(data).not.toHaveProperty('realm_id');
            expect(data).not.toHaveProperty('sub');
            // the acting identity's realm id must not appear anywhere in the body
            expect(JSON.stringify(data)).not.toContain(realm.id);
        }
    });

    it('should allow /authorize when the identity realm matches the client realm', async () => {
        // control for the realm gate: a client in the actor's own (master) realm
        // authorizes normally.
        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        const response = await suite.client
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: publicClient.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                code_challenge: codeChallenge,
                code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
                state: generateOAuth2CodeVerifier(),
            });

        expect(new URL(response.url).searchParams.get('code')).toBeTruthy();
    });

    it('should exchange a code for a name-identified public client scoped to its realm', async () => {
        const { data: realm } = await suite.client.realm.create(createFakeRealm());
        const { data: client } = await suite.client
            .client
            .create(createFakeClient({
                realmId: realm.id,
                authMethod: 'none',
                tokenBindingMethod: 'none',
                secret: null,
            }));
        const { data: scope } = await suite.client.scope.getOne(ScopeName.GLOBAL);

        await suite.client.clientScope.create({
            scopeId: scope.id,
            clientId: client.id,
        });

        const codeVerifier = generateOAuth2CodeVerifier();
        const codeChallenge = await buildOAuth2CodeChallenge(codeVerifier);

        const userClient = await loginAsRealmUser(realm);
        const response = await userClient
            .authorize
            .confirm({
                response_type: OAuth2AuthorizationResponseType.CODE,
                client_id: client.id,
                redirect_uri: 'https://example.com/redirect',
                scope: `${ScopeName.GLOBAL}`,
                code_challenge: codeChallenge,
                code_challenge_method: OAuth2AuthorizationCodeChallengeMethod.SHA_256,
                state: generateOAuth2CodeVerifier(),
            });

        const code = new URL(response.url).searchParams.get('code')!;

        const tokenResponse = await suite.client
            .token
            .createWithAuthorizationCode({
                client_id: client.name,
                redirect_uri: 'https://example.com/redirect',
                code,
                code_verifier: codeVerifier,
                realm_id: realm.id,
            });

        expect(tokenResponse.access_token).toBeDefined();
    });
});
