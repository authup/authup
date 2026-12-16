/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { ClientCertificateIdentity } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { EventSubscriber } from 'typeorm';
import { EntitySubscriber, buildEntityDestinations } from '../../subscriber/index.ts';
import { ClientCertificateIdentityEntity } from './entity.ts';

@EventSubscriber()
export class ClientCertificateIdentitySubscriber extends EntitySubscriber<ClientCertificateIdentity> {
    constructor() {
        super({
            type: EntityType.CLIENT_CERTIFICATE_IDENTITY,
            target: ClientCertificateIdentityEntity,
            destinations: buildEntityDestinations(EntityType.CLIENT_CERTIFICATE_IDENTITY, (data) => [data.realmId]),
        });
    }
}
