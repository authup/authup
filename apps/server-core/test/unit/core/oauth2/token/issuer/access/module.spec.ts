/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { randomUUID } from 'node:crypto';
import { OAuth2SubKind, OAuth2TokenKind } from '@authup/specs';
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import { OAuth2AccessTokenIssuer } from '../../../../../../../src/core/oauth2/token/issuer/access/module.ts';
import { FakeOAuth2TokenClaimsResolver } from '../../../../helpers/fake-oauth2-token-claims-resolver.ts';
import { FakeOAuth2TokenRepository } from '../../../../helpers/fake-oauth2-token-repository.ts';
import { FakeOAuth2TokenSigner } from '../../../../helpers/fake-oauth2-token-signer.ts';

describe('OAuth2AccessTokenIssuer', () => {
    const realmId = randomUUID();
    const userId = randomUUID();

    let repository: FakeOAuth2TokenRepository;
    let signer: FakeOAuth2TokenSigner;

    beforeEach(() => {
        repository = new FakeOAuth2TokenRepository();
        signer = new FakeOAuth2TokenSigner('signed-access-token');
    });

    describe('issue', () => {
        it('should carry the names the claims resolver reads from the records', async () => {
            const claimsResolver = new FakeOAuth2TokenClaimsResolver({ realm_name: 'master', client_name: 'web-app' });

            const issuer = new OAuth2AccessTokenIssuer(
                repository,
                signer,
                { issuer: 'https://auth.example.com' },
                undefined,
                claimsResolver,
            );

            const [, payload] = await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
                realm_name: 'renamed-since',
                client_name: 'renamed-since',
            });

            expect(payload.realm_name).toBe('master');
            expect(payload.client_name).toBe('web-app');
            expect(payload.iss).toBe('https://auth.example.com/realms/master');
        });

        it('should keep the names of the input the claims resolver does not answer', async () => {
            const issuer = new OAuth2AccessTokenIssuer(
                repository,
                signer,
                { issuer: 'https://auth.example.com' },
                undefined,
                new FakeOAuth2TokenClaimsResolver({}),
            );

            const [, payload] = await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
                realm_name: 'master',
            });

            expect(payload.realm_name).toBe('master');
            expect(payload.client_name).toBeUndefined();
            expect(payload.iss).toBe('https://auth.example.com/realms/master');
        });

        it('should insert with kind=ACCESS, sign, and persist', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer);

            const [token, payload] = await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
            });

            expect(token).toBe('signed-access-token');
            expect(repository.insertCalls).toContainEqual(
                expect.objectContaining({ kind: OAuth2TokenKind.ACCESS }),
            );
            expect(signer.signCalls).toContainEqual(payload);
            expect(repository.saveWithSignatureCalls).toContainEqual({ payload, signature: 'signed-access-token' });
        });

        it('should set iss to "<issuer>/realms/<realm_name>" when realm_name is present', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer, { issuer: 'https://auth.example.com' });

            await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
                realm_name: 'master',
            });

            expect(repository.insertCalls[0].iss).toEqual('https://auth.example.com/realms/master');
        });

        it('should set iss to the configured issuer when no realm_name is given', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer, { issuer: 'https://auth.example.com' });

            await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
            });

            expect(repository.insertCalls[0].iss).toEqual('https://auth.example.com');
        });

        it('should strip a trailing slash from the configured issuer', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer, { issuer: 'https://auth.example.com/' });

            await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
                realm_name: 'master',
            });

            expect(repository.insertCalls[0].iss).toEqual('https://auth.example.com/realms/master');
        });

        it('should strip a trailing slash from a sub-path issuer', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer, { issuer: 'https://example.com/auth/' });

            await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_name: 'master',
            });

            expect(repository.insertCalls[0].iss).toEqual('https://example.com/auth/realms/master');
        });

        it('should omit iss when no issuer is configured', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer);

            await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_name: 'master',
            });

            expect(repository.insertCalls[0].iss).toBeUndefined();
        });

        it('should carry the role claims the claims resolver answers, read with the resolved names', async () => {
            const claimsResolver = new FakeOAuth2TokenClaimsResolver(
                { realm_name: 'master' },
                { realm_access: { roles: ['editor'] }, global_access: { roles: ['admin'] } },
            );
            const issuer = new OAuth2AccessTokenIssuer(repository, signer, {}, undefined, claimsResolver);

            const [, payload] = await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
            });

            expect(payload.realm_access).toEqual({ roles: ['editor'] });
            expect(payload.global_access).toEqual({ roles: ['admin'] });
            expect(claimsResolver.resolveAccessCalls[0].realm_name).toBe('master');
        });

        it('should carry no role claims without a claims resolver', async () => {
            const issuer = new OAuth2AccessTokenIssuer(repository, signer);

            const [, payload] = await issuer.issue({
                sub: userId,
                sub_kind: OAuth2SubKind.USER,
                realm_id: realmId,
            });

            expect(payload.realm_access).toBeUndefined();
            expect(payload.global_access).toBeUndefined();
        });
    });
});
