/*
 * Copyright (c) 2025.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2AuthorizationCode } from '@authup/core-kit';
import type { ObjectOptional } from '@authup/kit';

export type OAuth2AuthorizationCodeRepositorySaveOptions = {
    maxAge?: number
};

export type OAuth2AuthorizationCodeInput = ObjectOptional<OAuth2AuthorizationCode, 'id'>;

export type OAuth2AuthorizationCodeRedemption = {
    client_id: string,
    session_id: string,
    /**
     * The refresh token the redemption issued: the root of the rotation chain
     * every later token of this code descends from.
     */
    refresh_token_id: string,
    access_token_id: string,
};

export interface IOAuth2AuthorizationCodeRepository {
    /**
     * Remember what a code was redeemed for, so a second redemption can revoke it.
     */
    saveRedemption(
        id: string,
        input: OAuth2AuthorizationCodeRedemption,
        options: Required<OAuth2AuthorizationCodeRepositorySaveOptions>,
    ): Promise<void>;

    findRedemption(id: string): Promise<OAuth2AuthorizationCodeRedemption | null>;

    removeById(id: string): Promise<void>;

    remove(entity: OAuth2AuthorizationCode): Promise<void>;

    findOneById(id: string) : Promise<OAuth2AuthorizationCode | null>;

    popOneById(id: string) : Promise<OAuth2AuthorizationCode | null>;

    save(
        input: OAuth2AuthorizationCodeInput,
        options?: OAuth2AuthorizationCodeRepositorySaveOptions
    ) : Promise<OAuth2AuthorizationCode>;
}
