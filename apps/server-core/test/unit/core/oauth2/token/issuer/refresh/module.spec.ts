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

        expect(payload).not.toHaveProperty('user_agent');
        expect(payload).not.toHaveProperty('remote_address');
        expect(payload).not.toHaveProperty('parent_id');
        expect(payload).not.toHaveProperty('realm_name');
        expect(payload).not.toHaveProperty('client_name');
    });

    it('should still name the realm in the issuer', async () => {
        const issuer = new OAuth2RefreshTokenIssuer(repository, signer, { issuer: 'https://auth.example.com' }, sessionTokenRepository);

        const [, payload] = await issuer.issue(input);

        expect(payload.iss).toBe('https://auth.example.com/realms/master');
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
