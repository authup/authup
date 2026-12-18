/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */
import type { Policy } from '@authup/core-kit';
import type { PathProvisioningRelations } from '../path/index.ts';
import type { BaseProvisioningEntity } from '../types.ts';

export type PolicyProvisioningEntity = BaseProvisioningEntity<Policy> & {
    attributes: Partial<Policy>,
    relations?: PathProvisioningRelations,
    extraAttributes?: Record<string, any>,
    children?: PolicyProvisioningEntity[],
};
