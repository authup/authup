/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createAttributeValueSchema } from '@authup/core-kit';
import { isAttributeKeyValid } from 'repoly';
import { ValidatorGroup } from '@authup/kit';
import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import type { EntityAttributeInput } from './types.ts';

/**
 * The writable pair of a role or user custom attribute row. The name
 * follows the custom attribute key rule (`isAttributeKeyValid`), so every
 * stored key is addressable as `attributes.<key>`; the value is any JSON
 * value but `null` within the stored length bound.
 */
export class EntityAttributeValidator extends Container<EntityAttributeInput> {
    protected override initialize() {
        super.initialize();

        const nameValidator = createValidator(
            z.string().trim().refine(isAttributeKeyValid, { message: 'The custom attribute key is invalid.' }),
        );

        this.mount('name', { group: ValidatorGroup.CREATE }, nameValidator);
        this.mount('name', { group: ValidatorGroup.UPDATE, optional: true }, nameValidator);

        const valueValidator = createValidator(createAttributeValueSchema());

        this.mount('value', { group: ValidatorGroup.CREATE }, valueValidator);
        this.mount('value', { group: ValidatorGroup.UPDATE, optional: true }, valueValidator);
    }
}
