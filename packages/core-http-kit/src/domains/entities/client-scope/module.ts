/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientScope } from '@authup/core-kit';
import { EntityAPISlim } from '../../entity-api-slim.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { ClientScopeCreatePayload, IClientScopeAPI } from './types.ts';

export class ClientScopeAPI extends EntityAPISlim<ClientScope, ClientScopeCreatePayload> implements IClientScopeAPI {
    constructor(context?: BaseAPIContext) {
        super('client-scopes', context);
    }
}
