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
import { REALM_MASTER_NAME, buildUserFakeEmail } from '@authup/core-kit';
import { ErrorCode } from '@authup/errors';
import { createFakeClient, createScopeRestrictedClient, httpRequest } from '../../../../utils/index.ts';
import { createTestApplication } from '../../../../app/index.ts';

// The OIDC userinfo endpoint is a dedicated flat route: it must never adopt
// the { data, meta } entity-record envelope, and discovery must advertise it.
describe('src/http/controllers/workflows/userinfo', () => {
    const suite = createTestApplication();

    beforeAll(async () => {
        await suite.setup();
    });

    afterAll(async () => {
        await suite.teardown();
    });

    it('should serve the standard claims of the user as a flat document', async () => {
        const { data: user } = await suite.client.user.getOne('@me');

        await suite.client.user.update(user.id, { firstName: 'Ada', lastName: 'Lovelace' });

        const response = await suite.client.userInfo.get<Record<string, any>>();

        expect(response).toEqual({
            sub: user.id,
            id: user.id,
            name: 'admin',
            nickname: user.displayName,
            preferred_username: user.displayName,
            given_name: 'Ada',
            family_name: 'Lovelace',
            email: buildUserFakeEmail('admin'),
            email_verified: user.emailVerified,
            updated_at: expect.any(Number),
        });
    });

    it.each([
        ['openid', false, false],
        ['profile', true, false],
        ['email', false, true],
        ['roles', false, false],
    ])('should narrow the claims to the scope %s', async (scope, profile, email) => {
        const { client, payload } = await createScopeRestrictedClient(suite, scope);

        const response = await client.userInfo.get<Record<string, any>>();

        expect(response.sub).toEqual(payload.sub);
        expect('name' in response).toEqual(profile);
        expect('email' in response).toEqual(email);
        expect('email_verified' in response).toEqual(email);
    });

    it('should answer only the subject for openid alone', async () => {
        const { client, payload } = await createScopeRestrictedClient(suite, 'openid');

        expect(await client.userInfo.get()).toEqual({ sub: payload.sub, id: payload.sub });
    });

    it('should name the roles of the user for the scope roles', async () => {
        const { client } = await createScopeRestrictedClient(suite, 'roles');

        const response = await client.userInfo.get<Record<string, any>>();

        expect(response.roles).toEqual(['admin']);
    });

    it('should answer a POST with the token in the header or in the form body', async () => {
        const { access_token: token } = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });

        const header = await httpRequest(suite, 'POST', '/userinfo', { headers: { Authorization: `Bearer ${token}` } });
        const form = await httpRequest(suite, 'POST', '/userinfo', { form: { access_token: token } });

        expect(header.status).toEqual(200);
        expect(form.status).toEqual(200);
        expect((await form.json()).sub).toEqual((await header.json()).sub);
    });

    it('should refuse an invalid form token and take it on no other route', async () => {
        const { access_token: token } = await suite.client.token.createWithPassword({ username: 'admin', password: 'start123' });

        const invalid = await httpRequest(suite, 'POST', '/userinfo', { form: { access_token: 'foo' } });

        expect(invalid.status).toEqual(401);
        expect(invalid.headers.get('www-authenticate')).toContain('error="invalid_token"');
        expect((await httpRequest(suite, 'POST', '/userinfo')).status).toEqual(401);
        expect((await httpRequest(suite, 'POST', '/roles', { form: { access_token: token, name: 'foo' } })).status).toEqual(401);
    });

    it('should refuse a client', async () => {
        const secret = 'userinfo-client-secret';
        const { data: entity } = await suite.client.client.create({
            ...createFakeClient(),
            secret,
            secretHashed: false,
            secretEncrypted: false,
        });
        const token = await suite.client.token.createWithClientCredentials({
            client_id: entity.id,
            client_secret: secret,
        });

        const response = await httpRequest(suite, 'GET', '/userinfo', { headers: { Authorization: `Bearer ${token.access_token}` } });
        const body = await response.json();

        expect(response.status).toEqual(403);
        expect(body.code).toEqual(ErrorCode.PERMISSION_DENIED);
    });

    it('should reject an unauthenticated request', async () => {
        const response = await httpRequest(suite, 'GET', '/userinfo');

        expect(response.status).toEqual(401);
    });

    it('should be advertised by discovery', async () => {
        const response = await fetch(`${suite.baseURL}/realms/${REALM_MASTER_NAME}/.well-known/openid-configuration`);
        const discovery = await response.json();

        expect(discovery.userinfo_endpoint).toMatch(/\/userinfo$/);
    });
});
