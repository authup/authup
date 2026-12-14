/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { ValidatorGroup } from '@authup/kit';
import { flattenIssueItems } from '@ebec/core';
import type { IContainer, Validator } from 'validup';
import {
    ValidupError,
    arrayOf,
    isValidupError,
    withGroup,
} from 'validup';

/**
 * A list of provisioning entities. Every element runs with the PROVISIONING
 * group whatever group the surrounding run carries, and a failure is
 * reported at its field: the file source prints one line per issue.
 */
export function createProvisioningEntitiesValidator<T extends Record<string, any>>(
    validator: IContainer<T>,
): Validator<unknown, T[]> {
    const entities = arrayOf(withGroup(validator, ValidatorGroup.PROVISIONING));

    return {
        ...entities,
        run: async (ctx) => {
            try {
                return await entities.run(ctx);
            } catch (e) {
                if (!isValidupError(e)) {
                    throw e;
                }

                throw new ValidupError(flattenIssueItems(e.issues));
            }
        },
    };
}
