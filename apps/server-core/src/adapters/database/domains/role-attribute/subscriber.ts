/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { RoleAttribute } from '@authup/core-kit';
import { EntityType, decodeAttributeRow } from '@authup/core-kit';
import { EventSubscriber } from 'typeorm';
import { EntitySubscriber, buildEntityDestinations } from '../../subscriber/index.ts';
import { RoleAttributeEntity } from './entity.ts';

@EventSubscriber()
export class RoleAttributeSubscriber extends EntitySubscriber<RoleAttribute> {
    constructor() {
        super({
            type: EntityType.ROLE_ATTRIBUTE,
            target: RoleAttributeEntity,
            destinations: buildEntityDestinations(EntityType.ROLE_ATTRIBUTE, (data) => [data.realmId]),
            present: decodeAttributeRow,
        });
    }
}
