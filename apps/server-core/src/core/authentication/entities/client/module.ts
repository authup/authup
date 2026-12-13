/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { Client } from '@authup/core-kit';
import { ClientAuthMethod, IdentityType } from '@authup/core-kit';
import { EntityCredentialsInvalidError, EntityInactiveError } from '@authup/errors';
import { OAuth2ClientError } from '@authup/specs';
import type { IIdentityResolver } from '../../../identity/index.ts';
import type { IRealmCipher } from '../../../key/index.ts';
import { ClientCredentialsService } from '../../credential/index.ts';
import { BaseCredentialsAuthenticator } from '../../base.ts';

export class ClientAuthenticator extends BaseCredentialsAuthenticator<Client> {
    protected identityResolver : IIdentityResolver;

    protected credentialsService : ClientCredentialsService;

    constructor(identityResolver: IIdentityResolver, options: { cipher?: IRealmCipher } = {}) {
        super();

        this.identityResolver = identityResolver;
        this.credentialsService = new ClientCredentialsService({ cipher: options.cipher });
    }

    async authenticate(key: string, secret: string, realmId?: string): Promise<Client> {
        const identity = await this.identityResolver.resolve(IdentityType.CLIENT, key, { realmKey: realmId });

        if (!identity || identity.type !== IdentityType.CLIENT) {
            throw new EntityCredentialsInvalidError({ entity: 'client' });
        }

        if (!identity.data.active) {
            throw new EntityInactiveError({ entity: 'client' });
        }

        if (identity.data.authMethod === ClientAuthMethod.SECRET) {
            const verified = await this.credentialsService.verify(secret, identity.data);

            if (!verified) {
                throw new EntityCredentialsInvalidError({ entity: 'client' });
            }
        } else {
            throw OAuth2ClientError.invalid();
        }

        return identity.data;
    }
}
