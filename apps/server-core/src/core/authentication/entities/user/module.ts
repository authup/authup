/*
 * Copyright (c) 2025.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

import type { User } from '@authup/core-kit';
import { IdentityType } from '@authup/core-kit';
import { EntityCredentialsInvalidError, EntityInactiveError } from '@authup/errors';
import type { IIdentityResolver } from '../../../identity/index.ts';
import { UserCredentialsService } from '../../credential/index.ts';
import { BaseCredentialsAuthenticator } from '../../base.ts';

export class UserAuthenticator extends BaseCredentialsAuthenticator<User> {
    protected identityResolver : IIdentityResolver;

    protected credentialsService : UserCredentialsService;

    constructor(identityResolver: IIdentityResolver) {
        super();

        this.identityResolver = identityResolver;
        this.credentialsService = new UserCredentialsService();
    }

    async authenticate(key: string, secret: string, realmId?: string): Promise<User> {
        const identity = await this.identityResolver.resolve(IdentityType.USER, key, { realmKey: realmId });

        if (!identity || identity.type !== IdentityType.USER) {
            // an unknown name costs the same as a wrong password
            await this.credentialsService.verify(secret, {} as User);

            throw new EntityCredentialsInvalidError({ entity: 'user' });
        }

        const verified = await this.credentialsService.verify(secret, identity.data);

        if (!verified) {
            throw new EntityCredentialsInvalidError({ entity: 'user' });
        }

        if (!identity.data.active) {
            throw new EntityInactiveError({ entity: 'user' });
        }

        return identity.data;
    }
}
