/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import type { OAuth2TokenPayload } from '@authup/specs';
import { OAuth2SubKind, OAuth2TokenKind } from '@authup/specs';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { OAuth2RefreshTokenIssuer } from '../../../../../../../src/core/oauth2/token/issuer/refresh/module.ts';
import { FakeRealmRepository } from '../../../../entities/realm/fake-repository.ts';
import { FakeOAuth2TokenRepository } from '../../../../helpers/fake-oauth2-token-repository.ts';
import { FakeOAuth2TokenSigner } from '../../../../helpers/fake-oauth2-token-signer.ts';
import { FakeSessionTokenRepository } from '../../../../helpers/fake-session-token-repository.ts';

describe('OAuth2RefreshTokenIssuer', () => {
    const realmId = randomUUID();
    const userId = randomUUID();
    const clientId = randomUUID();
    const sessionId = randomUUID();
    const parentId = randomUUID();

    let repository: FakeOAuth2TokenRepository;
    let signer: FakeOAuth2TokenSigner;
    let sessionTokenRepository: FakeSessionTokenRepository;
    let input: OAuth2TokenPayload;

    beforeEach(() => {
        repository = new FakeOAuth2TokenRepository();
        signer = new FakeOAuth2TokenSigner('signed-refresh-token');
        sessionTokenRepository = new FakeSessionTokenRepository();
        input = {
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
            realm_id: realmId,
            realm_name: 'master',
            client_id: clientId,
            client_name: 'web-app',
            session_id: sessionId,
            scope: 'global',
            user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
            remote_address: '203.0.113.10',
            parent_id: parentId,
        };
    });

    it('should sign what the refresh grant reads and what the next access token is built from', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, {}, sessionTokenRepository);

        const [token, payload] = await issuer.issue(input);

        expect(token).toBe('signed-refresh-token');
        expect(signer.signCalls).toContainEqual(payload);
        expect(payload).toMatchObject({
            kind: OAuth2TokenKind.REFRESH,
            sub: userId,
            sub_kind: OAuth2SubKind.USER,
            realm_id: realmId,
            client_id: clientId,
            session_id: sessionId,
            scope: 'global',
        });
        expect(payload.jti).toBeDefined();
        expect(payload.exp).toBeDefined();
    });

    it('should not sign what the session and its token row already hold', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, {}, sessionTokenRepository);

        const [, payload] = await issuer.issue(input);

        expect(payload.user_agent).toBeUndefined();
        expect(payload.remote_address).toBeUndefined();
        expect(payload.parent_id).toBeUndefined();
        expect(payload.realm_name).toBeUndefined();
        expect(payload.client_name).toBeUndefined();
    });

    it('should not sign a claim of the access token', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, {}, sessionTokenRepository);

        const [, payload] = await issuer.issue({
            ...input,
            realm_access: { roles: ['admin'] },
            global_access: { roles: ['admin'] },
            refresh_token_id: randomUUID(),
        });

        expect(payload.realm_access).toBeUndefined();
        expect(payload.global_access).toBeUndefined();
        expect(payload.refresh_token_id).toBeUndefined();
    });

    it('should carry what the next access token is built from', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, {}, sessionTokenRepository);
        const carried : OAuth2TokenPayload = {
            aud: 'https://api.example.com',
            sid: sessionId,
            auth_time: 1_700_000_000,
            amr: ['pwd', 'otp'],
            acr: 'urn:authup:mfa',
            cnf: { 'x5t#S256': 'thumbprint' },
            cap: ['document:read'],
            act: { sub: clientId, sub_kind: OAuth2SubKind.CLIENT },
        };

        const [, payload] = await issuer.issue({ ...input, ...carried });

        expect(payload).toMatchObject(carried);
    });

    it('should still name the realm in the issuer', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, { issuer: 'https://auth.example.com' }, sessionTokenRepository);

        const [, payload] = await issuer.issue(input);

        expect(payload.iss).toBe('https://auth.example.com/realms/master');
    });

    it('should name the realm in the issuer from the realm record, without carrying the name', async () => {
        const realmRepository = new FakeRealmRepository();
        const realm = await realmRepository.resolve(undefined, true);

        const issuer = new OAuth2RefreshTokenIssuer(
            repository,
            signer,
            { issuer: 'https://auth.example.com' },
            sessionTokenRepository,
            realmRepository,
        );

        const [, payload] = await issuer.issue({
            ...input,
            realm_id: realm.id,
            realm_name: undefined,
        });

        expect(payload.iss).toBe(`https://auth.example.com/realms/${realm.name}`);
        expect(payload.realm_name).toBeUndefined();
    });

    it('should record the request and the lineage on the token row', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, {}, sessionTokenRepository);

        const [, payload] = await issuer.issue(input);

        const row = await sessionTokenRepository.findOneById(payload.jti as string);

        expect(row).toMatchObject({
            sessionId,
            clientId,
            kind: 'refresh',
            parentId,
            ipAddress: '203.0.113.10',
            userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        });
    });
});
