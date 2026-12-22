/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserAttribute } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { decodeAttributeRow } from 'repoly';
import { EventSubscriber } from 'typeorm';
import { EntitySubscriber, buildEntityDestinations } from '../../subscriber/index.ts';
import { UserAttributeEntity } from './entity.ts';

@EventSubscriber()
export class UserAttributeSubscriber extends EntitySubscriber<UserAttribute> {
    constructor() {
        super({
            type: EntityType.USER_ATTRIBUTE,
            target: UserAttributeEntity,
            destinations: buildEntityDestinations(EntityType.USER_ATTRIBUTE, (data) => [data.realmId]),
            present: decodeAttributeRow,
        });
    }
}
