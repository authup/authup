/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidatorGroup } from '@authup/kit';
import type { IContainer, Validator } from 'validup';
import { arrayOf, withGroup } from 'validup';

/**
 * A list of provisioning entities. Every element runs with the PROVISIONING
 * group whatever group the surrounding run carries.
 */
export function createProvisioningEntitiesValidator<T extends Record<string, any>>(
    validator: IContainer<T>,
): Validator<unknown, T[]> {
    return arrayOf(withGroup(validator, ValidatorGroup.PROVISIONING));
}
