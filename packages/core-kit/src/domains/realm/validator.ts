/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import { createValidator } from '@validup/zod';
import { Container } from 'validup';
import { z } from 'zod';
import { ValidatorGroup } from '@authup/kit';
import { ATTRIBUTE_VALUE_LENGTH_MAX, encodeAttributeValue } from '../attribute/index.ts';
import { flattenProperties } from '../property/index.ts';
import { REALM_PROPERTIES } from './properties.ts';
import type { RealmSettings } from './properties.ts';
import type { Realm } from './entity.ts';
import { isRealmNameValid } from './helpers.ts';

export class RealmValidator extends Container<Realm & RealmSettings> {
    protected override initialize() {
        super.initialize();

        const nameValidator = createValidator(
            z
                .string()
                .trim()
                .toLowerCase()
                .min(3)
                .max(128)
                .check((ctx) => {
                    try {
                        isRealmNameValid(ctx.value, { throwOnFailure: true });
                    } catch (e) {
                        ctx.issues.push({
                            input: ctx.value,
                            code: 'custom',
                            message: e instanceof Error ? e.message : 'The realm name is not valid.',
                        });
                    }
                }),
        );

        this.mount('name', { group: [ValidatorGroup.CREATE, ValidatorGroup.PROVISIONING] }, nameValidator);
        this.mount('name', {
            group: ValidatorGroup.UPDATE,
            optional: true,
        }, nameValidator);

        this.mount(
            'displayName',
            { optional: true },
            createValidator(z.string().min(3).max(256).nullable()),
        );

        this.mount(
            'description',
            { optional: true },
            createValidator(z.string().min(5).max(4096).nullable()),
        );

        this.mount(
            'builtIn',
            {
                group: ValidatorGroup.PROVISIONING,
                optional: true,
            },
            createValidator(z.boolean()),
        );

        for (const [name, definition] of Object.entries(flattenProperties(REALM_PROPERTIES))) {
            // a setting is stored as an attribute row: its encoded value
            // fits the value column.
            const schema = definition.schema.refine(
                (value) => value === null || typeof value === 'undefined' ||
                    encodeAttributeValue(value).value.length <= ATTRIBUTE_VALUE_LENGTH_MAX,
                { message: `A setting value is at most ${ATTRIBUTE_VALUE_LENGTH_MAX} characters long.` },
            );

            this.mount(name, { optional: true }, createValidator(schema));
        }
    }
}
