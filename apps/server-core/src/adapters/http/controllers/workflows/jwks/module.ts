/*
 * Copyright (c) 2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { OAuth2JsonWebKey } from '@authup/specs';
import {
    DContext,
    DController,
    DGet,
    DPath,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import type { Repository } from 'typeorm';
import type { KeyEntity } from '../../../../database/domains/index.ts';
import { getRequestStringParam } from '../../../request/index.ts';
import { getJwkRouteHandler, getJwksRouteHandler } from './handlers/index.ts';

export type JwkControllerContext = {
    repository: Repository<KeyEntity>
};

@DController('')
export class JwkController {
    protected repository: Repository<KeyEntity>;

    constructor(ctx: JwkControllerContext) {
        this.repository = ctx.repository;
    }

    @DGet('/jwks', [])
    async getManyJwks(
        @DContext() event: IAppEvent,
    ): Promise<{ keys: OAuth2JsonWebKey[] }> {
        return getJwksRouteHandler(this.repository, getRequestStringParam(event, 'realmId'));
    }

    @DGet('/jwks/:id', [])
    async getOneJwks(@DPath('id') id: string): Promise<OAuth2JsonWebKey> {
        return getJwkRouteHandler(this.repository, id);
    }
}
