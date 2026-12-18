/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { mountPathRelations } from '../path/utils.ts';
import type { PermissionProvisioningRelations } from './types.ts';

export class PermissionProvisioningRelationsValidator extends Container<PermissionProvisioningRelations> {
    protected initialize() {
        super.initialize();

        mountPathRelations(this);

        this.mount('policies', { optional: true }, createValidator(
            z.array(z.string()),
        ));
    }
}
