/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientTokenExchangeCapability } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { ClientTokenExchangeCapabilityCreatePayload, ClientTokenExchangeCapabilityUpdatePayload, IClientTokenExchangeCapabilityAPI } from './types.ts';

export class ClientTokenExchangeCapabilityAPI
    extends EntityAPI<ClientTokenExchangeCapability, ClientTokenExchangeCapabilityCreatePayload, ClientTokenExchangeCapabilityUpdatePayload>
    implements IClientTokenExchangeCapabilityAPI {
    constructor(context?: BaseAPIContext) {
        super('client-token-exchange-capabilities', context);
    }
}
