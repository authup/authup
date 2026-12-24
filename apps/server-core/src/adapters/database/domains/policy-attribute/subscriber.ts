/*
 * Copyright (c) 2022-2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PolicyAttribute } from '@authup/core-kit';
import { EntityType } from '@authup/core-kit';
import { decodeAttributeRow } from 'repoly';
import { EventSubscriber } from 'typeorm';
import { EntitySubscriber, buildEntityDestinations } from '../../subscriber/index.ts';
import { PolicyAttributeEntity } from './entity.ts';

@EventSubscriber()
export class PolicyAttributeSubscriber extends EntitySubscriber<PolicyAttribute> {
    constructor() {
        super({
            type: EntityType.POLICY_ATTRIBUTE,
            target: PolicyAttributeEntity,
            destinations: buildEntityDestinations(EntityType.POLICY_ATTRIBUTE, (data) => [data.realmId]),
            present: decodeAttributeRow,
        });
    }
}
