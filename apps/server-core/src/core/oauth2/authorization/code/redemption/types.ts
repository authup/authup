/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2AuthorizationCode } from '@authup/core-kit';
import type { OAuth2TokenPayload } from '@authup/specs';
import type { ISessionTokenRepository } from '../../../session-token/index.ts';
import type { IOAuth2TokenRevoker } from '../../../token/index.ts';
import type { IOAuth2AuthorizationCodeRepository } from '../repository/index.ts';

export type OAuth2AuthorizationCodeRedemptionManagerContext = {
    repository: IOAuth2AuthorizationCodeRepository,
    sessionTokenRepository: ISessionTokenRepository,
    tokenRevoker: IOAuth2TokenRevoker,
};

/**
 * RFC 6749 §4.1.2: a code presented a second time revokes the tokens it was
 * redeemed for.
 */
export interface IOAuth2AuthorizationCodeRedemptionManager {
    /**
     * Remember the tokens a code was redeemed for.
     */
    record(
        code: OAuth2AuthorizationCode,
        accessToken: OAuth2TokenPayload,
        refreshToken: OAuth2TokenPayload,
    ): Promise<void>;

    /**
     * Revoke the tokens of an already redeemed code, the rotated ones
     * included. Nothing happens for an unknown code or another client, and the
     * session stays, since other applications share it.
     */
    revoke(code: string, clientId: string): Promise<void>;
}
