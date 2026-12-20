/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2AuthorizationCode, SessionToken } from '@authup/core-kit';
import { describe, expect, it } from 'vitest';
import type {
    IOAuth2AuthorizationCodeRepository,
    ISessionTokenRepository,
    OAuth2AuthorizationCodeRedemption,
} from '../../../../../../../src/core/index.ts';
import { OAuth2AuthorizationCodeRedemptionManager } from '../../../../../../../src/core/index.ts';

const CODE = { id: 'code', client_id: 'client-a' } as OAuth2AuthorizationCode;

const token = (id: string, input: Partial<SessionToken> = {}) => ({
    id,
    sessionId: 'session',
    parentId: null,
    refreshTokenId: null,
    expiresAt: '2030-01-01T00:00:00.000Z',
    ...input,
} as SessionToken);

function createManager(tokens: SessionToken[]) {
    const redemptions = new Map<string, OAuth2AuthorizationCodeRedemption>();
    const revoked: (string | undefined)[] = [];

    const manager = new OAuth2AuthorizationCodeRedemptionManager({
        repository: {
            saveRedemption: async (id: string, input: OAuth2AuthorizationCodeRedemption) => {
                redemptions.set(id, input);
            },
            findRedemption: async (id: string) => redemptions.get(id) ?? null,
        } as Partial<IOAuth2AuthorizationCodeRepository> as IOAuth2AuthorizationCodeRepository,
        sessionTokenRepository: { findBySessionId: async () => tokens } as Partial<ISessionTokenRepository> as ISessionTokenRepository,
        tokenRevoker: {
            revoke: async (payload) => {
                revoked.push(payload.jti);
            },
        },
    });

    return { manager, revoked };
}

describe('OAuth2AuthorizationCodeRedemptionManager', () => {
    // the newest first: the chain must not depend on the order of the rows
    const tokens = [
        token('access-3', { refreshTokenId: 'refresh-3' }),
        token('refresh-3', { parentId: 'refresh-2' }),
        token('access-2', { refreshTokenId: 'refresh-2' }),
        token('refresh-2', { parentId: 'refresh-1' }),
        token('access-1'),
        token('refresh-1'),
        token('other-access', { refreshTokenId: 'other-refresh' }),
        token('other-refresh'),
    ];

    const record = (manager: OAuth2AuthorizationCodeRedemptionManager) => manager.record(
        CODE,
        { jti: 'access-1' },
        { jti: 'refresh-1', session_id: 'session' },
    );

    it('should revoke the whole rotation chain of the code and no other token of the session', async () => {
        const { manager, revoked } = createManager(tokens);

        await record(manager);
        await manager.revoke('code', 'client-a');

        expect(revoked.sort()).toEqual(['access-1', 'access-2', 'access-3', 'refresh-1', 'refresh-2', 'refresh-3']);
    });

    it.each([
        ['another client', 'code', 'client-b'],
        ['an unknown code', 'unknown', 'client-a'],
    ])('should revoke nothing for %s', async (_label, code, clientId) => {
        const { manager, revoked } = createManager(tokens);

        await record(manager);
        await manager.revoke(code, clientId);

        expect(revoked).toEqual([]);
    });
});
