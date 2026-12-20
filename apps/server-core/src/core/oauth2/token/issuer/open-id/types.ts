/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2TokenPayload } from '@authup/specs';
import type { Identity } from '@authup/core-kit';
import type { IOAuth2TokenRepository } from '../../repository/index.ts';
import type { IOAuth2TokenSigner } from '../../signer/index.ts';
import type { IOAuth2TokenIssuer, OAuth2TokenIssuerOptions, OAuth2TokenIssuerResponse } from '../types.ts';
import type { IIdentityResolver } from '../../../../identity/index.ts';
import type { IOAuth2OpenIDClaimsResolver } from '../../../openid/index.ts';

export type OAuth2OpenIDTokenIssuerContext = {
    options?: OAuth2TokenIssuerOptions,

    repository: IOAuth2TokenRepository,
    signer: IOAuth2TokenSigner,

    identityResolver: IIdentityResolver,
    claimsResolver: IOAuth2OpenIDClaimsResolver,
};

export interface IOAuth2OpenIDTokenIssuer extends IOAuth2TokenIssuer {
    issueWithIdentity(
        input: OAuth2TokenPayload,
        identity: Identity,
        options?: OAuth2TokenIssuerOptions
    ) : Promise<OAuth2TokenIssuerResponse>;
}
