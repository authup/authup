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
import { Client as HTTPClient } from '@authup/core-http-kit';
import { UserAuthenticatorKind } from '@authup/core-kit';
import {
    createFakeClient,
    createFakeUser,
    expectClientError,
    restrictTokenScope,
} from '../../../../utils/index.ts';
import { createTestApplication } from '../../../../app/index.ts';

// A token without the `global` scope delegates none of its identity's
// authority: the ownership shortcuts of the own-account routes must deny it
// like the permission gates already do.
describe('src/http/controllers/security/own-account-scope', () => {
    const suite = createTestApplication({
        config: (config) => {
            config.mfaEnabled = true;
        },
    });

    const password = 'own-account-scope-pw';

    let userId: string;
    let userName: string;
    let sessionId: string;
    let full: HTTPClient;
    let restricted: HTTPClient;

    let clientFull: HTTPClient;
    let clientRestricted: HTTPClient;

    beforeAll(async () => {
        await suite.setup();

        const { data: user } = await suite.client.user.create(createFakeUser({ password }));
        const login = await suite.client.token.createWithPassword({ username: user.name, password });

        userId = user.id;
        userName = user.name;

        full = new HTTPClient({ baseURL: suite.baseURL });
        full.setAuthorizationHeader({ type: 'Bearer', token: login.access_token });

        const narrowed = await restrictTokenScope(suite, login.access_token, 'openid');

        restricted = narrowed.client;
        sessionId = narrowed.payload.session_id as string;

        const secret = 'own-account-scope-secret';
        const { data: client } = await suite.client.client.create({
            ...createFakeClient(),
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const grant = await suite.client.token.createWithClientCredentials({
            client_id: client.id,
            client_secret: secret,
            scope: 'global',
        });

        clientFull = new HTTPClient({ baseURL: suite.baseURL });
        clientFull.setAuthorizationHeader({ type: 'Bearer', token: grant.access_token });

        clientRestricted = (await restrictTokenScope(suite, grant.access_token, 'openid')).client;
    });

    afterAll(async () => {
        await suite.teardown();
    });

    describe('a user token without the global scope', () => {
        it('should not list its own sessions', async () => {
            await expectClientError(() => restricted.session.getMany(), { status: 403 });
        });

        it('should not read its own session', async () => {
            await expectClientError(() => restricted.session.getOne(sessionId), { status: 403 });
        });

        it('should not revoke its own session', async () => {
            await expectClientError(() => restricted.session.delete(sessionId), { status: 403 });
        });

        it('should not revoke its other sessions', async () => {
            await suite.client.token.createWithPassword({ username: userName, password });

            await expectClientError(() => restricted.session.deleteMany(), { status: 403 });

            const { data } = await full.session.getMany();

            expect(data.length).toBeGreaterThanOrEqual(2);
        });

        it('should not list its own session tokens', async () => {
            await expectClientError(() => restricted.sessionToken.getMany(), { status: 403 });
        });

        it('should not revoke its own session tokens', async () => {
            await expectClientError(
                () => restricted.sessionToken.deleteMany({ filters: { sessionId } }),
                { status: 403 },
            );
        });

        it('should not list its own consents', async () => {
            await expectClientError(() => restricted.consent.getMany(), { status: 403 });
        });

        it('should not list its own linked accounts', async () => {
            await expectClientError(() => restricted.identityProviderAccount.getMany(), { status: 403 });
        });

        it('should not list its own events', async () => {
            await expectClientError(() => restricted.event.getMany(), { status: 403 });
        });

        // the own user record stays readable: only the account routes above
        // and below are closed
        it('should still read its own user', async () => {
            expect((await restricted.user.getOne('@me')).data.id).toEqual(userId);
            expect((await restricted.user.getOne(userId)).data.id).toEqual(userId);
        });

        it('should not manage its own authenticators', async () => {
            await expectClientError(() => restricted.userAuthenticator.getMany('@me'), { status: 403 });
            await expectClientError(
                () => restricted.userAuthenticator.enroll('@me', { kind: UserAuthenticatorKind.TOTP }),
                { status: 403 },
            );

            // unconfirmed, so the session owes no factor yet
            const enrolled = await full.userAuthenticator.enroll('@me', { kind: UserAuthenticatorKind.TOTP });

            await expectClientError(
                () => restricted.userAuthenticator.getOne('@me', enrolled.data.id),
                { status: 403 },
            );
            await expectClientError(
                () => restricted.userAuthenticator.delete('@me', enrolled.data.id),
                { status: 403 },
            );

            const { data } = await full.userAuthenticator.getMany('@me');

            expect(data.map((entity) => entity.id)).toContain(enrolled.data.id);

            await full.userAuthenticator.delete('@me', enrolled.data.id);
        });
    });

    describe('a user token with the global scope', () => {
        it('should keep reaching its own account', async () => {
            const sessions = await full.session.getMany();

            expect(sessions.data.map((entity) => entity.id)).toContain(sessionId);
            expect((await full.session.getOne(sessionId)).data.id).toEqual(sessionId);

            const tokens = await full.sessionToken.getMany();

            expect(tokens.data.length).toBeGreaterThanOrEqual(1);

            expect((await full.consent.getMany()).data).toEqual([]);
            expect((await full.identityProviderAccount.getMany()).data).toEqual([]);
            expect(Array.isArray((await full.event.getMany()).data)).toBe(true);
            expect((await full.user.getOne('@me')).data.id).toEqual(userId);
            expect((await full.userAuthenticator.getMany('@me')).data).toEqual([]);
        });

        it('should keep revoking its own sessions', async () => {
            const other = await suite.client.token.createWithPassword({ username: userName, password });
            const { payload } = await restrictTokenScope(suite, other.access_token, 'global');

            const { data } = await full.session.delete(payload.session_id as string);

            expect(data.id).toEqual(payload.session_id);

            await suite.client.token.createWithPassword({ username: userName, password });

            const { count } = await full.session.deleteMany();

            expect(count).toBeGreaterThanOrEqual(1);
        });
    });

    describe('a client token', () => {
        it('should not list its own sessions without the global scope', async () => {
            await expectClientError(() => clientRestricted.session.getMany(), { status: 403 });
            await expectClientError(() => clientRestricted.sessionToken.getMany(), { status: 403 });
            await expectClientError(() => clientRestricted.consent.getMany(), { status: 403 });
            await expectClientError(() => clientRestricted.event.getMany(), { status: 403 });
        });

        it('should keep listing its own sessions with the global scope', async () => {
            const { data } = await clientFull.session.getMany();

            expect(data.length).toBeGreaterThanOrEqual(1);
        });
    });
});
