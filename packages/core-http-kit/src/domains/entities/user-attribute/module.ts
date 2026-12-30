/*
 * Copyright (c) 2021-2024.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { UserAttribute } from '@authup/core-kit';
import { EntityAPI } from '../../entity-api.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IUserAttributeAPI, UserAttributeCreatePayload, UserAttributeUpdatePayload } from './types.ts';

export class UserAttributeAPI extends EntityAPI<UserAttribute, UserAttributeCreatePayload, UserAttributeUpdatePayload> implements IUserAttributeAPI {
    constructor(context?: BaseAPIContext) {
        super('user-attributes', context);
    }
}
