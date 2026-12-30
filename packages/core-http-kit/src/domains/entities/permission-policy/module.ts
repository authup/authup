/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { PermissionPolicy } from '@authup/core-kit';
import { EntityAPISlim } from '../../entity-api-slim.ts';
import type { BaseAPIContext } from '../../types-base.ts';
import type { IPermissionPolicyAPI, PermissionPolicyCreatePayload } from './types.ts';

export class PermissionPolicyAPI extends EntityAPISlim<PermissionPolicy, PermissionPolicyCreatePayload> implements IPermissionPolicyAPI {
    constructor(context?: BaseAPIContext) {
        super('permission-policies', context);
    }
}
